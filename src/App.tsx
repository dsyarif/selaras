/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AngkasDatabaseState,
  AngkasRecord,
  LkjDatabaseState,
  LkjNarrativeRecord,
  MonitoringQuarter,
  P3kpwPeriodeType,
  PegawaiMonitoringState,
  PegawaiMonitoringStatus,
  PeriodeSettingsState,
  RealisasiAnggaranBulanRecord,
  RealisasiDatabaseState,
  RealisasiKinerjaRecord,
  RenaksiDatabaseState,
  RenaksiRecord,
  RenjaDatabaseState,
  RenjaIndikatorMetaRecord,
  RenjaSubkegiatanRecord,
  RenjaTahapanType,
  RenstraDatabaseState,
  RenstraKegiatan,
  RenstraProgram,
  RenstraSasaran,
  RenstraSubkegiatan,
  RenstraTujuan,
  UraianTugasDatabaseState,
  UraianTugasPeriodeMode,
  UraianTugasRecord,
} from './types/renstra';
import { MasterDataState } from './types/master';
import {
  CASCADING_STORAGE_KEY,
  createRenstraPeriod,
  ensureRenstraTujuans,
  exportCascadingRenstraToCSV,
  getActiveRenstraPeriodMeta,
  INITIAL_TUJUAN_DATA,
  loadRenstraFromStorage,
  recalculateCascadingPagu,
  recalculateTujuanSasaranPagu,
  resetRenstraStorage,
  saveRenstraToStorage,
  switchRenstraPeriod,
  syncActivePeriodIntoArchive,
} from './utils/cascadingRenstraData';
import { detectInitialActivePeriod } from './utils/activePeriodDetector';
import {
  loadMasterDataFromStorage,
  saveMasterDataToStorage,
} from './utils/masterData';
import {
  loadRenjaFromStorage,
  makeRenjaMetaKey,
  makeRenjaRecordKey,
  resetRenjaStorage,
  saveRenjaToStorage,
} from './utils/renjaData';
import {
  loadRenaksiFromStorage,
  RENAKSI_STORAGE_KEY,
  saveRenaksiToStorage,
} from './utils/renaksiData';
import {
  ANGKAS_STORAGE_KEY,
  loadAngkasFromStorage,
  makeAngkasKey,
  ParsedAngkasImportRow,
  saveAngkasToStorage,
  splitPaguEvenlyMonths,
} from './utils/angkasData';
import {
  REALISASI_STORAGE_KEY,
  loadRealisasiFromStorage,
  saveRealisasiToStorage,
} from './utils/realisasiData';
import {
  URAIAN_TUGAS_STORAGE_KEY,
  getP3kpwPeriodeType,
  isP3kpwRecord,
  loadUraianTugasFromStorage,
  matchesUraianTugasTahapan,
  normalizeUraianTugasState,
  saveUraianTugasToStorage,
} from './utils/uraianTugasData';
import {
  LKJ_STORAGE_KEY,
  loadLkjFromStorage,
  saveLkjToStorage,
} from './utils/dokumenLkjData';
import {
  loadPegawaiMonitoringFromStorage,
  PEGAWAI_MONITORING_STORAGE_KEY,
  savePegawaiMonitoringToStorage,
  upsertPegawaiMonitoringStatus,
} from './utils/pegawaiMonitoringData';
import {
  getYearTwAccess,
  isYearRenaksiTargetEditable,
  loadPeriodeSettingsFromStorage,
  savePeriodeSettingsToStorage,
} from './utils/periodeSettings';
import { getAuditActorName } from './utils/auditTrail';
import {
  fetchFromDiskDatabase,
  saveToDiskDatabase,
  SimDiskDatabasePayload,
} from './utils/diskStorage';
import {
  fetchFromSupabaseDatabase,
  getSupabaseSyncStatus,
  resolveSupabaseConfig,
  saveToSupabaseDatabase,
  subscribeSupabaseSyncStatus,
  SupabaseSyncStatus,
} from './utils/supabaseDb';
import { SupabaseSettingsModal } from './components/SupabaseSettingsModal';
import { syncBodyScrollLock } from './utils/useLockBodyScroll';
import {
  applyUiPreferencesToDocument,
  loadUiPreferences,
  saveUiPreferences,
  UiPreferences,
} from './utils/uiPreferences';
import { RenstraSidebar, MainMenuTab } from './components/RenstraSidebar';
import { RenstraTopbar } from './components/RenstraTopbar';
import { RenstraMasterData } from './components/RenstraMasterData';
import { RenstraOverview } from './components/RenstraOverview';
import { RenjaView } from './components/RenjaView';
import { RenaksiView } from './components/RenaksiView';
import { AngkasView } from './components/AngkasView';
import { RealisasiView } from './components/RealisasiView';
import { MonitoringPegawaiView } from './components/MonitoringPegawaiView';
import { UraianTugasView } from './components/UraianTugasView';
import { DokumenRktPreviewView } from './components/DokumenRktPreviewView';
import { DokumenRkoPreviewView } from './components/DokumenRkoPreviewView';
import { DokumenRenaksiPreviewView } from './components/DokumenRenaksiPreviewView';
import { DokumenPkPreviewView } from './components/DokumenPkPreviewView';
import { DokumenLkjPreviewView } from './components/DokumenLkjPreviewView';
import { DashboardView } from './components/DashboardView';
import {
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  X,
} from 'lucide-react';
import { ModalPortal } from './components/ModalPortal';
import { LoginView } from './components/LoginView';
import { PegawaiPortalView } from './components/PegawaiPortalView';
import { UraianTugasImportSaveMode } from './components/ImportUraianTugasModal';
import {
  AuthSession,
  clearAuthSessionStorage,
  loadAuthSessionFromStorage,
  normalizeNipKey,
  saveAuthSessionToStorage,
} from './utils/authSession';
import { RenstraEditorModal } from './components/RenstraEditorModal';
import { RenstraTargetParentEditorModal } from './components/RenstraTargetParentEditorModal';
import { PeriodeSettingsModal } from './components/PeriodeSettingsModal';

type CopyModuleKey =
  | 'renja'
  | 'renaksi'
  | 'angkas'
  | 'realisasi'
  | 'uraian_tugas';

interface PendingCopyDialogState {
  module: CopyModuleKey;
  moduleLabel: string;
  title: string;
  description: string;
  warningNote: string;
  execute: () => void;
}

interface CopyUndoSnapshot {
  module: CopyModuleKey;
  moduleLabel: string;
  actionLabel: string;
  savedAtLabel: string;
  restore: () => void;
}

export default function App() {
  const [renstraState, setRenstraState] = useState<RenstraDatabaseState>(() =>
    loadRenstraFromStorage()
  );

  const [masterState, setMasterState] = useState<MasterDataState>(() =>
    loadMasterDataFromStorage()
  );

  const [renjaState, setRenjaState] = useState<RenjaDatabaseState>(() =>
    loadRenjaFromStorage(
      renstraState.programs,
      masterState.bidangList,
      masterState.pegawaiList
    )
  );

  const [renaksiState, setRenaksiState] = useState<RenaksiDatabaseState>(() =>
    loadRenaksiFromStorage()
  );

  const [angkasState, setAngkasState] = useState<AngkasDatabaseState>(() =>
    loadAngkasFromStorage()
  );

  const [realisasiState, setRealisasiState] = useState<RealisasiDatabaseState>(
    () => loadRealisasiFromStorage()
  );

  const [uraianTugasState, setUraianTugasState] =
    useState<UraianTugasDatabaseState>(() => loadUraianTugasFromStorage());

  const [lkjState, setLkjState] = useState<LkjDatabaseState>(() =>
    loadLkjFromStorage()
  );

  const [monitoringState, setMonitoringState] =
    useState<PegawaiMonitoringState>(() => loadPegawaiMonitoringFromStorage());

  const [periodeSettings, setPeriodeSettings] = useState<PeriodeSettingsState>(() =>
    loadPeriodeSettingsFromStorage()
  );

  const renstraPeriodMeta = useMemo(
    () => getActiveRenstraPeriodMeta(renstraState),
    [renstraState]
  );

  const detectedActivePeriod = useMemo(
    () =>
      detectInitialActivePeriod({
        renstraYears: renstraPeriodMeta.allYears,
        renjaState,
        renaksiState,
        angkasState,
        realisasiState,
        uraianTugasState,
        periodeSettings,
      }),
    [
      renstraPeriodMeta.allYears,
      renjaState,
      renaksiState,
      angkasState,
      realisasiState,
      uraianTugasState,
      periodeSettings,
    ]
  );

  const [activeTab, setActiveTab] = useState<MainMenuTab>('dashboard');
  const [renjaTahapan, setRenjaTahapanState] = useState<RenjaTahapanType>(
    () => detectedActivePeriod.tahapan
  );
  const [selectedYear, setSelectedYearState] = useState<number>(
    () => detectedActivePeriod.year
  );
  const userChangedPeriodRef = useRef<boolean>(false);

  const setRenjaTahapan = (next: RenjaTahapanType) => {
    userChangedPeriodRef.current = true;
    setRenjaTahapanState(next);
  };
  const setSelectedYear = (next: number) => {
    userChangedPeriodRef.current = true;
    setSelectedYearState(next);
  };

  useEffect(() => {
    if (userChangedPeriodRef.current) return;
    setSelectedYearState(detectedActivePeriod.year);
    setRenjaTahapanState(detectedActivePeriod.tahapan);
  }, [detectedActivePeriod.year, detectedActivePeriod.tahapan]);

  const handleSwitchRenstraPeriod = (periodId: string) => {
    const nextState = switchRenstraPeriod(renstraState, periodId);
    setRenstraState(nextState);
    saveRenstraToStorage(nextState);
    const nextMeta = getActiveRenstraPeriodMeta(nextState);
    const nextDetected = detectInitialActivePeriod({
      renstraYears: nextMeta.allYears,
      renjaState,
      renaksiState,
      angkasState,
      realisasiState,
      uraianTugasState,
      periodeSettings,
    });
    userChangedPeriodRef.current = true;
    setSelectedYearState(nextDetected.year);
    setRenjaTahapanState(nextDetected.tahapan);
  };

  const handleCreateRenstraPeriod = (
    startYear: number,
    cloneStructure: boolean
  ) => {
    const nextState = createRenstraPeriod(
      renstraState,
      startYear,
      cloneStructure
    );
    setRenstraState(nextState);
    saveRenstraToStorage(nextState);
    userChangedPeriodRef.current = true;
    setSelectedYearState(startYear);
    setRenjaTahapanState('Penetapan');
  };
  const [authSession, setAuthSession] = useState<AuthSession | null>(() =>
    loadAuthSessionFromStorage()
  );

  // Modal editors for Data Renstra (Tujuan, Sasaran, Program, Kegiatan, Subkegiatan)
  const [editingTujuan, setEditingTujuan] = useState<RenstraTujuan | null>(null);
  const [editingSasaran, setEditingSasaran] = useState<RenstraSasaran | null>(null);
  const [editingProgram, setEditingProgram] = useState<RenstraProgram | null>(null);
  const [editingKegiatan, setEditingKegiatan] = useState<RenstraKegiatan | null>(null);
  const [editingSubkegiatan, setEditingSubkegiatan] = useState<RenstraSubkegiatan | null>(null);

  const [isPeriodeModalOpen, setIsPeriodeModalOpen] = useState<boolean>(false);
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] =
    useState<boolean>(false);
  const [supabaseSyncStatus, setSupabaseSyncStatus] =
    useState<SupabaseSyncStatus>(() => getSupabaseSyncStatus());
  const [isRefreshingCloud, setIsRefreshingCloud] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const isRefreshingCloudRef = useRef<boolean>(false);
  const lastSyncTimestampRef = useRef<number>(0);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false);

  // Pop-up Peringatan Salin Data & Cadangan Kembalikan Data Sebelumnya
  const [pendingCopyDialog, setPendingCopyDialog] =
    useState<PendingCopyDialogState | null>(null);
  const [copySnapshots, setCopySnapshots] = useState<
    Partial<Record<CopyModuleKey, CopyUndoSnapshot>>
  >({});
  const [copyStatusNotice, setCopyStatusNotice] = useState<string>('');

  const [uiPrefs, setUiPrefs] = useState<UiPreferences>(() =>
    loadUiPreferences()
  );

  useEffect(() => {
    applyUiPreferencesToDocument(uiPrefs);
    saveUiPreferences(uiPrefs);
  }, [uiPrefs]);

  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== 'undefined') {
      return (
        document.documentElement.classList.contains('dark') ||
        window.matchMedia('(prefers-color-scheme: dark)').matches
      );
    }
    return false;
  });

  useEffect(() => {
    const cfg = resolveSupabaseConfig();
    if (cfg.enabled) {
      setSupabaseSyncStatus((prev) => ({ ...prev, mode: 'supabase' }));
    }
    return subscribeSupabaseSyncStatus((next) => {
      setSupabaseSyncStatus(next);
    });
  }, []);

  const applyHydratedPayload = (diskData: SimDiskDatabasePayload) => {
    if (diskData.masterState && Array.isArray(diskData.masterState.pegawaiList)) {
      setMasterState(diskData.masterState);
      localStorage.setItem(
        'sim_renstra_master_data_v1',
        JSON.stringify(diskData.masterState)
      );
    }
    if (
      diskData.renstraState &&
      diskData.renstraState.version >= 5 &&
      Array.isArray(diskData.renstraState.programs)
    ) {
      const normalizedRenstra = ensureRenstraTujuans(diskData.renstraState);
      setRenstraState(normalizedRenstra);
      localStorage.setItem(
        CASCADING_STORAGE_KEY,
        JSON.stringify(normalizedRenstra)
      );
    }
    if (diskData.renjaState && diskData.renjaState.penetapan) {
      const isLegacyV3 = !diskData.renjaState.metaPenetapan;
      const cleanSubMap = (
        map: Record<string, RenjaSubkegiatanRecord>
      ): Record<string, RenjaSubkegiatanRecord> => {
        if (!isLegacyV3) return map;
        const cleaned: Record<string, RenjaSubkegiatanRecord> = {};
        Object.keys(map).forEach((k) => {
          const r = map[k];
          if (r.pagu === 0 && Number(r.target) === 0 && !r.catatan) {
            cleaned[k] = {
              ...r,
              bidangId: '',
              pengampuNip: '',
              pengampuNips: [],
            };
          } else {
            cleaned[k] = {
              ...r,
              pengampuNips:
                r.pengampuNips && r.pengampuNips.length > 0
                  ? r.pengampuNips
                  : r.pengampuNip
                  ? [r.pengampuNip]
                  : [],
            };
          }
        });
        return cleaned;
      };

      const normalizedRenja: RenjaDatabaseState = {
        ...diskData.renjaState,
        penetapan: cleanSubMap(diskData.renjaState.penetapan),
        perubahan: cleanSubMap(diskData.renjaState.perubahan || {}),
        metaPenetapan: diskData.renjaState.metaPenetapan || {},
        metaPerubahan: diskData.renjaState.metaPerubahan || {},
      };
      setRenjaState(normalizedRenja);
      localStorage.setItem(
        'sim_renja_separated_v4',
        JSON.stringify(normalizedRenja)
      );
      if (isLegacyV3) {
        void saveToDiskDatabase({ renjaState: normalizedRenja });
      }
    }
    if (diskData.renaksiState && diskData.renaksiState.penetapan) {
      setRenaksiState(diskData.renaksiState);
      localStorage.setItem(
        RENAKSI_STORAGE_KEY,
        JSON.stringify(diskData.renaksiState)
      );
    }
    if (diskData.angkasState && diskData.angkasState.penetapan) {
      setAngkasState(diskData.angkasState);
      localStorage.setItem(
        ANGKAS_STORAGE_KEY,
        JSON.stringify(diskData.angkasState)
      );
    }
    if (
      diskData.realisasiState &&
      diskData.realisasiState.kinerjaPenetapan
    ) {
      setRealisasiState(diskData.realisasiState);
      localStorage.setItem(
        REALISASI_STORAGE_KEY,
        JSON.stringify(diskData.realisasiState)
      );
    }
    if (
      diskData.uraianTugasState &&
      Array.isArray(diskData.uraianTugasState.items)
    ) {
      const normalizedUt = normalizeUraianTugasState(diskData.uraianTugasState);
      setUraianTugasState(normalizedUt);
      localStorage.setItem(
        URAIAN_TUGAS_STORAGE_KEY,
        JSON.stringify(normalizedUt)
      );
      if ((diskData.uraianTugasState.version || 1) < 2) {
        void saveToDiskDatabase({ uraianTugasState: normalizedUt });
      }
    }
    if (diskData.lkjState && diskData.lkjState.records) {
      setLkjState(diskData.lkjState);
      localStorage.setItem(
        LKJ_STORAGE_KEY,
        JSON.stringify(diskData.lkjState)
      );
    }
    if (diskData.periodeSettings && diskData.periodeSettings.tahunRenja) {
      setPeriodeSettings(diskData.periodeSettings);
      localStorage.setItem(
        'sim_periode_settings_v1',
        JSON.stringify(diskData.periodeSettings)
      );
    }
    if (diskData.pegawaiMonitoring && diskData.pegawaiMonitoring.records) {
      setMonitoringState(diskData.pegawaiMonitoring);
      localStorage.setItem(
        PEGAWAI_MONITORING_STORAGE_KEY,
        JSON.stringify(diskData.pegawaiMonitoring)
      );
    }
  };

  // Sinkronisasi awal dengan Supabase (jika aktif) atau file lokal `data/sim_database.json`
  useEffect(() => {
    let isMounted = true;
    fetchFromDiskDatabase().then((diskData) => {
      if (!isMounted || !diskData) return;

      if (diskData.exists) {
        applyHydratedPayload(diskData);
        setLastSyncedAt(new Date().toISOString());
        lastSyncTimestampRef.current = Date.now();

        // Jika variabel lingkungan VITE_SUPABASE_URL aktif tetapi cloud masih kosong,
        // otomatis migrasi data lokal dari sim_database.json ke Supabase sekali jalan.
        if (
          diskData.supabaseEmpty &&
          diskData.localDiskExists &&
          ['env', 'default', 'server'].includes(resolveSupabaseConfig().source)
        ) {
          void saveToSupabaseDatabase(
            {
              masterState: diskData.masterState || masterState,
              renstraState: diskData.renstraState || renstraState,
              renjaState: diskData.renjaState || renjaState,
              renaksiState: diskData.renaksiState || renaksiState,
              angkasState: diskData.angkasState || angkasState,
              realisasiState: diskData.realisasiState || realisasiState,
              uraianTugasState: diskData.uraianTugasState || uraianTugasState,
              lkjState: diskData.lkjState || lkjState,
              periodeSettings: diskData.periodeSettings || periodeSettings,
            },
            { forceFullPush: true }
          );
        }
      } else if (diskData.source === 'disk' && !diskData.supabaseEmpty) {
        const supaCfg = resolveSupabaseConfig();
        if (!supaCfg.enabled || !supaCfg.url || !supaCfg.anonKey) {
          void saveToDiskDatabase({
            masterState,
            renstraState,
            renjaState,
            renaksiState,
            angkasState,
            realisasiState,
            uraianTugasState,
            lkjState,
            periodeSettings,
          });
        }
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    syncBodyScrollLock();
  }, [
    activeTab,
    editingTujuan,
    editingSasaran,
    editingProgram,
    editingKegiatan,
    editingSubkegiatan,
    isPeriodeModalOpen,
    isSupabaseModalOpen,
  ]);

  const handlePushFullDataToSupabase = async (): Promise<boolean> => {
    return saveToSupabaseDatabase(
      {
        masterState,
        renstraState,
        renjaState,
        renaksiState,
        angkasState,
        realisasiState,
        uraianTugasState,
        lkjState,
        periodeSettings,
      },
      { forceFullPush: true }
    );
  };

  const handlePullFromSupabase = async (): Promise<boolean> => {
    if (isRefreshingCloudRef.current) return false;
    isRefreshingCloudRef.current = true;
    setIsRefreshingCloud(true);
    try {
      const cloudData = await fetchFromSupabaseDatabase();
      if (!cloudData || !cloudData.exists) return false;
      applyHydratedPayload(cloudData);
      setLastSyncedAt(new Date().toISOString());
      lastSyncTimestampRef.current = Date.now();
      return true;
    } finally {
      isRefreshingCloudRef.current = false;
      setIsRefreshingCloud(false);
    }
  };

  // Auto-refresh berkala (saat tab kembali aktif + polling tiap 3 menit)
  useEffect(() => {
    if (supabaseSyncStatus.mode !== 'supabase') return;
    if (
      supabaseSyncStatus.state === 'empty_cloud' ||
      supabaseSyncStatus.state === 'schema_missing'
    ) {
      return;
    }

    const AUTO_REFRESH_COOLDOWN_MS = 60 * 1000;
    const AUTO_REFRESH_INTERVAL_MS = 3 * 60 * 1000;

    const isUserActivelyEditing = () => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        el.isContentEditable
      );
    };

    const maybeRefresh = () => {
      if (document.visibilityState !== 'visible') return;
      if (isUserActivelyEditing()) return;
      if (isRefreshingCloudRef.current) return;
      if (Date.now() - lastSyncTimestampRef.current < AUTO_REFRESH_COOLDOWN_MS) {
        return;
      }
      void handlePullFromSupabase();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        maybeRefresh();
      }
    };

    window.addEventListener('focus', maybeRefresh);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const intervalId = window.setInterval(
      maybeRefresh,
      AUTO_REFRESH_INTERVAL_MS
    );

    return () => {
      window.removeEventListener('focus', maybeRefresh);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, [supabaseSyncStatus.mode, supabaseSyncStatus.state]);

  const handleUpdatePeriodeSettings = (nextSettings: PeriodeSettingsState) => {
    setPeriodeSettings(nextSettings);
    savePeriodeSettingsToStorage(nextSettings);
  };

  const handleUpdateRenstraState = (newState: RenstraDatabaseState) => {
    setRenstraState(newState);
    saveRenstraToStorage(newState);
    void saveToDiskDatabase({ renstraState: newState });
  };

  const handleResetRenstra = () => {
    const initial = resetRenstraStorage();
    setRenstraState(initial);
    void saveToDiskDatabase({ renstraState: initial });
  };

  const handleUpdateMasterState = (newMasterState: MasterDataState) => {
    setMasterState(newMasterState);
    saveMasterDataToStorage(newMasterState);
  };

  const handleUpdateRenjaState = (newRenjaState: RenjaDatabaseState) => {
    setRenjaState(newRenjaState);
    saveRenjaToStorage(newRenjaState);
  };

  const handleUpdateRenaksiState = (newRenaksiState: RenaksiDatabaseState) => {
    setRenaksiState(newRenaksiState);
    saveRenaksiToStorage(newRenaksiState);
  };

  const handleSaveUraianTugas = (item: UraianTugasRecord) => {
    const stampedItem: UraianTugasRecord = {
      ...item,
      updatedAt: new Date().toISOString(),
      updatedBy: getAuditActorName(authSession),
    };
    setUraianTugasState((prev) => {
      const exists = prev.items.some((r) => r.id === stampedItem.id);
      const nextItems = exists
        ? prev.items.map((r) => (r.id === stampedItem.id ? stampedItem : r))
        : [stampedItem, ...prev.items];
      const nextState: UraianTugasDatabaseState = {
        ...prev,
        lastUpdated: stampedItem.updatedAt!,
        items: nextItems,
      };
      saveUraianTugasToStorage(nextState);
      return nextState;
    });
  };

  const handleDeleteUraianTugas = (id: string) => {
    setUraianTugasState((prev) => {
      const nextState: UraianTugasDatabaseState = {
        ...prev,
        lastUpdated: new Date().toISOString(),
        items: prev.items.filter((r) => r.id !== id),
      };
      saveUraianTugasToStorage(nextState);
      return nextState;
    });
  };

  const handleUpdatePegawaiMonitoringStatus = (params: {
    year: number;
    tw: MonitoringQuarter;
    pegawaiNip: string;
    status: PegawaiMonitoringStatus;
    catatan?: string;
  }) => {
    setMonitoringState((prev) => {
      const nextState = upsertPegawaiMonitoringStatus(prev, {
        ...params,
        updatedBy: getAuditActorName(authSession),
      });
      savePegawaiMonitoringToStorage(nextState);
      return nextState;
    });
  };

  const handleSaveLkjNarrative = (record: LkjNarrativeRecord) => {
    const nowIso = new Date().toISOString();
    const stampedRecord: LkjNarrativeRecord = {
      ...record,
      updatedAt: nowIso,
      updatedBy: getAuditActorName(authSession),
    };
    setLkjState((prev) => {
      const nextState: LkjDatabaseState = {
        ...prev,
        lastUpdated: nowIso,
        records: {
          ...prev.records,
          [stampedRecord.key]: stampedRecord,
        },
      };
      saveLkjToStorage(nextState);
      return nextState;
    });
  };

  const showCopyStatusNotice = (message: string) => {
    setCopyStatusNotice(message);
    window.setTimeout(() => {
      setCopyStatusNotice((cur) => (cur === message ? '' : cur));
    }, 5500);
  };

  const registerCopySnapshot = (
    module: CopyModuleKey,
    moduleLabel: string,
    actionLabel: string,
    restore: () => void
  ) => {
    const savedAtLabel = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setCopySnapshots((prev) => ({
      ...prev,
      [module]: {
        module,
        moduleLabel,
        actionLabel,
        savedAtLabel,
        restore,
      },
    }));
  };

  const handleRestoreCopySnapshot = (module: CopyModuleKey) => {
    const snap = copySnapshots[module];
    if (!snap) return;
    snap.restore();
    setCopySnapshots((prev) => {
      const next = { ...prev };
      delete next[module];
      return next;
    });
    showCopyStatusNotice(
      `Data ${snap.moduleLabel} berhasil dikembalikan ke kondisi sebelum "${snap.actionLabel}".`
    );
  };

  const handleImportUraianTugas = (
    records: UraianTugasRecord[],
    meta: {
      saveMode: UraianTugasImportSaveMode;
      periodeMode: UraianTugasPeriodeMode;
      year: number;
      tahapan?: RenjaTahapanType;
      p3kpwPeriode?: P3kpwPeriodeType;
    }
  ) => {
    const prevSnapshot: UraianTugasDatabaseState = JSON.parse(
      JSON.stringify(uraianTugasState)
    );

    const targetIsP3 =
      meta.periodeMode === 'p3kpw' ||
      meta.periodeMode === 'p3kpw_lintas_tahun';

    setUraianTugasState((prev) => {
      let baseItems = prev.items;
      if (meta.saveMode === 'replace') {
        baseItems = prev.items.filter((item) => {
          if (item.year !== meta.year) return true;
          const itemIsP3 = isP3kpwRecord(item);
          if (targetIsP3) {
            if (!itemIsP3) return true;
            if (meta.p3kpwPeriode) {
              return getP3kpwPeriodeType(item) !== meta.p3kpwPeriode;
            }
            return false;
          }
          if (itemIsP3) return true;
          const targetTahapan = meta.tahapan || 'Penetapan';
          return !matchesUraianTugasTahapan(item, targetTahapan);
        });
      }
      const nowIso = new Date().toISOString();
      const actor = getAuditActorName(authSession);
      const stampedRecords = records.map((rec) => ({
        ...rec,
        updatedAt: nowIso,
        updatedBy: actor,
      }));
      const nextState: UraianTugasDatabaseState = {
        ...prev,
        version: 2,
        lastUpdated: nowIso,
        items: [...stampedRecords, ...baseItems],
      };
      saveUraianTugasToStorage(nextState);
      return nextState;
    });

    if (meta.saveMode === 'replace') {
      registerCopySnapshot(
        'uraian_tugas',
        targetIsP3 ? 'Uraian Tugas P3KPW' : 'Uraian Tugas',
        `Impor (Ganti) ${records.length} data Tahun ${meta.year}`,
        () => {
          setUraianTugasState(prevSnapshot);
          saveUraianTugasToStorage(prevSnapshot);
        }
      );
    }
  };

  const handleCopyUraianTugasFromPrevYear = (
    targetYear: number,
    scope?: {
      pageMode: 'reguler' | 'p3kpw';
      tahapan?: RenjaTahapanType;
      p3kpwPeriode?: P3kpwPeriodeType;
    }
  ) => {
    const prevYear = targetYear - 1;
    const isP3Scope = scope?.pageMode === 'p3kpw';
    const targetTahapan = scope?.tahapan || 'Penetapan';

    const sourceItems = (uraianTugasState.items || []).filter((item) => {
      if (!item || item.isActive === false || item.year !== prevYear) {
        return false;
      }
      const itemIsP3 = isP3kpwRecord(item);
      if (isP3Scope) {
        if (!itemIsP3) return false;
        if (scope?.p3kpwPeriode) {
          return getP3kpwPeriodeType(item) === scope.p3kpwPeriode;
        }
        return true;
      }
      if (itemIsP3) return false;
      return matchesUraianTugasTahapan(item, targetTahapan);
    });
    if (sourceItems.length === 0) {
      showCopyStatusNotice(
        `Tidak ada data ${isP3Scope ? 'Uraian Tugas P3KPW' : `Uraian Tugas (${targetTahapan})`} di Tahun ${prevYear} yang dapat disalin.`
      );
      return;
    }

    setPendingCopyDialog({
      module: 'uraian_tugas',
      moduleLabel: isP3Scope ? 'Uraian Tugas P3KPW' : 'Uraian Tugas',
      title: `Peringatan: Salin Data Tahun ${prevYear} ke ${targetYear}`,
      description: `Sebanyak ${sourceItems.length} uraian tugas dari Tahun ${prevYear} akan disalin ke Tahun ${targetYear} (target dan urutan dipertahankan, realisasi direset kosong).`,
      warningNote:
        'Cadangan data Uraian Tugas sebelumnya akan disimpan otomatis sehingga Anda dapat mengembalikannya jika diperlukan.',
      execute: () => {
        const prevSnapshot: UraianTugasDatabaseState = JSON.parse(
          JSON.stringify(uraianTugasState)
        );
        const nowIso = new Date().toISOString();
        const cloned: UraianTugasRecord[] = sourceItems.map((item, idx) => ({
          ...item,
          id: `ut-copy-${targetYear}-${Date.now()}-${idx}`,
          year: targetYear,
          pengampuNips: [...item.pengampuNips],
          targetTw: [...item.targetTw],
          realisasiBersamaTw: [null, null, null, null],
          realisasiPerAnggotaTw: undefined,
          updatedAt: nowIso,
        }));

        const nextState: UraianTugasDatabaseState = {
          ...uraianTugasState,
          version: 2,
          lastUpdated: nowIso,
          items: [...cloned, ...uraianTugasState.items],
        };
        setUraianTugasState(nextState);
        saveUraianTugasToStorage(nextState);

        registerCopySnapshot(
          'uraian_tugas',
          isP3Scope ? 'Uraian Tugas P3KPW' : 'Uraian Tugas',
          `Salin Data ${prevYear} ke ${targetYear}`,
          () => {
            setUraianTugasState(prevSnapshot);
            saveUraianTugasToStorage(prevSnapshot);
          }
        );
      },
    });
  };

  const handleCopyUraianTugasPenetapanToPerubahan = (targetYear: number) => {
    const sourceItems = (uraianTugasState.items || []).filter(
      (item) =>
        item &&
        item.isActive !== false &&
        !isP3kpwRecord(item) &&
        item.year === targetYear &&
        matchesUraianTugasTahapan(item, 'Penetapan')
    );

    if (sourceItems.length === 0) {
      showCopyStatusNotice(
        `Tidak ada data Uraian Tugas Penetapan pada Tahun ${targetYear} yang dapat disalin ke Perubahan.`
      );
      return;
    }

    setPendingCopyDialog({
      module: 'uraian_tugas',
      moduleLabel: 'Uraian Tugas',
      title: `Peringatan: Salin Uraian Tugas Penetapan ${targetYear} ke Perubahan ${targetYear}`,
      description: `Sebanyak ${sourceItems.length} Uraian Tugas (non-P3KPW) Penetapan Tahun ${targetYear} akan disalin ke tahapan Perubahan Tahun ${targetYear}.`,
      warningNote:
        'Data Uraian Tugas Perubahan (non-P3KPW) di tahun ini akan diganti dengan hasil salinan terbaru. Cadangan otomatis tersedia.',
      execute: () => {
        const prevSnapshot: UraianTugasDatabaseState = JSON.parse(
          JSON.stringify(uraianTugasState)
        );
        const nowIso = new Date().toISOString();
        const remaining = (uraianTugasState.items || []).filter(
          (item) =>
            !(
              item.year === targetYear &&
              !isP3kpwRecord(item) &&
              matchesUraianTugasTahapan(item, 'Perubahan')
            )
        );

        const cloned: UraianTugasRecord[] = sourceItems.map((item, idx) => ({
          ...item,
          id: `ut-perubahan-${targetYear}-${Date.now()}-${idx}`,
          tahapan: 'Perubahan',
          periodeMode: 'reguler',
          pengampuNips: [...item.pengampuNips],
          targetTw: [...item.targetTw],
          realisasiBersamaTw: [...item.realisasiBersamaTw],
          realisasiPerAnggotaTw: undefined,
          updatedAt: nowIso,
        }));

        const nextState: UraianTugasDatabaseState = {
          ...uraianTugasState,
          version: 2,
          lastUpdated: nowIso,
          items: [...cloned, ...remaining],
        };
        setUraianTugasState(nextState);
        saveUraianTugasToStorage(nextState);

        registerCopySnapshot(
          'uraian_tugas',
          'Uraian Tugas',
          `Salin Penetapan ${targetYear} ke Perubahan ${targetYear}`,
          () => {
            setUraianTugasState(prevSnapshot);
            saveUraianTugasToStorage(prevSnapshot);
          }
        );
      },
    });
  };

  const handleReorderUraianTugas = (
    updates: { id: string; urutan: number }[]
  ) => {
    if (!updates || updates.length === 0) return;
    const map = new Map<string, number>();
    updates.forEach((u) => map.set(u.id, u.urutan));
    const nowIso = new Date().toISOString();
    const actor = getAuditActorName(authSession);
    setUraianTugasState((prev) => {
      const nextState: UraianTugasDatabaseState = {
        ...prev,
        version: 2,
        lastUpdated: nowIso,
        items: (prev.items || []).map((item) => {
          const nextUrutan = map.get(item.id);
          return nextUrutan !== undefined
            ? { ...item, urutan: nextUrutan, updatedAt: nowIso, updatedBy: actor }
            : item;
        }),
      };
      saveUraianTugasToStorage(nextState);
      return nextState;
    });
  };

  const handleUpdateAngkasState = (newAngkasState: AngkasDatabaseState) => {
    setAngkasState(newAngkasState);
    saveAngkasToStorage(newAngkasState);
  };

  const handleUpdateRealisasiState = (
    newRealisasiState: RealisasiDatabaseState
  ) => {
    setRealisasiState(newRealisasiState);
    saveRealisasiToStorage(newRealisasiState);
  };

  const handleSaveRealisasiKinerja = (
    _tahapan: RenjaTahapanType,
    record: RealisasiKinerjaRecord
  ) => {
    const nowIso = new Date().toISOString();
    const stampedRecord: RealisasiKinerjaRecord = {
      ...record,
      updatedAt: nowIso,
      updatedBy: getAuditActorName(authSession),
    };
    handleUpdateRealisasiState({
      ...realisasiState,
      kinerjaPenetapan: {
        ...realisasiState.kinerjaPenetapan,
        [stampedRecord.key]: stampedRecord,
      },
      kinerjaPerubahan: {
        ...realisasiState.kinerjaPerubahan,
        [stampedRecord.key]: stampedRecord,
      },
      lastUpdated: nowIso,
    });
  };

  const handleCopyRealisasiKinerjaPenetapanToPerubahanYear = (year: number) => {
    setPendingCopyDialog({
      module: 'realisasi',
      moduleLabel: 'Realisasi Kinerja',
      title: `Peringatan: Salin Realisasi Kinerja Penetapan ${year} ke Perubahan ${year}`,
      description: `Seluruh capaian Realisasi Kinerja Penetapan Tahun ${year} akan disalin ke tahapan Perubahan Tahun ${year}.`,
      warningNote:
        'Data Realisasi Kinerja Perubahan yang sudah ada di tahun ini akan ditimpa. Anda tetap dapat mengembalikan data sebelumnya setelah salin selesai.',
      execute: () => {
        const prevSnapshot: RealisasiDatabaseState = JSON.parse(
          JSON.stringify(realisasiState)
        );
        const nextPerubahan = { ...realisasiState.kinerjaPerubahan };
        Object.keys(realisasiState.kinerjaPenetapan).forEach((key) => {
          const rec = realisasiState.kinerjaPenetapan[key];
          if (rec && rec.year === year) {
            nextPerubahan[key] = { ...rec };
          }
        });

        handleUpdateRealisasiState({
          ...realisasiState,
          kinerjaPerubahan: nextPerubahan,
          lastUpdated: new Date().toISOString(),
        });

        registerCopySnapshot(
          'realisasi',
          'Realisasi Kinerja',
          `Salin Realisasi Penetapan ${year} ke Perubahan ${year}`,
          () => handleUpdateRealisasiState(prevSnapshot)
        );
      },
    });
  };

  const handleSaveRealisasiAnggaranBulan = (
    record: RealisasiAnggaranBulanRecord
  ) => {
    handleUpdateRealisasiState({
      ...realisasiState,
      anggaranBulanan: {
        ...(realisasiState.anggaranBulanan || {}),
        [record.key]: record,
      },
      lastUpdated: new Date().toISOString(),
    });
  };

  const handleDeleteRealisasiAnggaranBulan = (year: number, month: number) => {
    const key = `${year}__${String(month).padStart(2, '0')}`;
    const nextBulanan = { ...(realisasiState.anggaranBulanan || {}) };
    delete nextBulanan[key];
    handleUpdateRealisasiState({
      ...realisasiState,
      anggaranBulanan: nextBulanan,
      lastUpdated: new Date().toISOString(),
    });
  };

  const handleResetRealisasiAnggaranYear = (year: number) => {
    const nextBulanan = { ...(realisasiState.anggaranBulanan || {}) };
    Object.keys(nextBulanan).forEach((k) => {
      if (nextBulanan[k]?.year === year) {
        delete nextBulanan[k];
      }
    });
    handleUpdateRealisasiState({
      ...realisasiState,
      anggaranBulanan: nextBulanan,
      lastUpdated: new Date().toISOString(),
    });
  };

  // Simpan 1 record Angkas manual & opsional sinkronkan Pagu ke Renja
  const handleSaveAngkasRecord = (
    tahapan: RenjaTahapanType,
    record: AngkasRecord,
    syncPaguToRenja = false
  ) => {
    const nowIso = new Date().toISOString();
    const stampedRecord: AngkasRecord = {
      ...record,
      updatedAt: nowIso,
      updatedBy: getAuditActorName(authSession),
    };
    const nextBucket =
      tahapan === 'Penetapan'
        ? { ...angkasState.penetapan, [stampedRecord.key]: stampedRecord }
        : { ...angkasState.perubahan, [stampedRecord.key]: stampedRecord };

    handleUpdateAngkasState({
      ...angkasState,
      penetapan: tahapan === 'Penetapan' ? nextBucket : angkasState.penetapan,
      perubahan: tahapan === 'Perubahan' ? nextBucket : angkasState.perubahan,
      lastUpdated: nowIso,
    });

    if (syncPaguToRenja) {
      const rKey = makeRenjaRecordKey(stampedRecord.year, stampedRecord.subkegiatanKode);
      const currentRenjaBucket =
        tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
      const existingRenja = currentRenjaBucket[rKey];
      if (existingRenja) {
        handleSaveRenjaRecord(tahapan, {
          ...existingRenja,
          pagu: stampedRecord.total,
        });
      }
    }
  };

  // Impor batch baris Angkas dari Excel/CSV & opsional sinkronkan Pagu ke Renja
  const handleImportAngkasRows = (
    tahapan: RenjaTahapanType,
    year: number,
    validRows: ParsedAngkasImportRow[],
    syncPaguToRenja: boolean
  ) => {
    const nextAngkasBucket =
      tahapan === 'Penetapan'
        ? { ...angkasState.penetapan }
        : { ...angkasState.perubahan };

    const nextRenjaBucket =
      tahapan === 'Penetapan'
        ? { ...renjaState.penetapan }
        : { ...renjaState.perubahan };

    const nowIso = new Date().toISOString();
    const actor = getAuditActorName(authSession);

    for (const row of validRows) {
      if (!row.existsInCatalog) continue;
      const aKey = makeAngkasKey(year, row.kode);
      nextAngkasBucket[aKey] = {
        key: aKey,
        year,
        subkegiatanKode: row.kode,
        nama: row.namaRenstra || row.namaCsv,
        months: row.months,
        total: row.sumMonths,
        updatedAt: nowIso,
        updatedBy: actor,
      };

      if (syncPaguToRenja) {
        const rKey = makeRenjaRecordKey(year, row.kode);
        const existingRenja = nextRenjaBucket[rKey];
        if (existingRenja) {
          nextRenjaBucket[rKey] = {
            ...existingRenja,
            pagu: row.sumMonths,
            updatedAt: nowIso,
            updatedBy: actor,
          };
        }
      }
    }

    handleUpdateAngkasState({
      ...angkasState,
      penetapan:
        tahapan === 'Penetapan' ? nextAngkasBucket : angkasState.penetapan,
      perubahan:
        tahapan === 'Perubahan' ? nextAngkasBucket : angkasState.perubahan,
      lastUpdated: new Date().toISOString(),
    });

    if (syncPaguToRenja) {
      handleUpdateRenjaState({
        ...renjaState,
        penetapan:
          tahapan === 'Penetapan' ? nextRenjaBucket : renjaState.penetapan,
        perubahan:
          tahapan === 'Perubahan' ? nextRenjaBucket : renjaState.perubahan,
        lastUpdated: new Date().toISOString(),
      });
    }
  };

  // Salin Angkas Penetapan ke Angkas Perubahan untuk tahun terpilih
  const handleCopyAngkasPenetapanToPerubahanYear = (year: number) => {
    setPendingCopyDialog({
      module: 'angkas',
      moduleLabel: 'Data Angkas',
      title: `Peringatan: Salin Angkas Penetapan ${year} ke Perubahan ${year}`,
      description: `Seluruh rincian Anggaran Kas bulanan Penetapan Tahun ${year} akan disalin ke tahapan Perubahan Tahun ${year}.`,
      warningNote:
        'Data Angkas Perubahan yang sudah tersimpan di tahun ini akan ditimpa. Cadangan data sebelumnya disimpan otomatis agar dapat dikembalikan.',
      execute: () => {
        const prevSnapshot: AngkasDatabaseState = JSON.parse(
          JSON.stringify(angkasState)
        );
        const nextPerubahan = { ...angkasState.perubahan };
        Object.keys(angkasState.penetapan).forEach((key) => {
          const rec = angkasState.penetapan[key];
          if (rec && rec.year === year) {
            nextPerubahan[key] = {
              ...rec,
              months: [...rec.months],
            };
          }
        });

        handleUpdateAngkasState({
          ...angkasState,
          perubahan: nextPerubahan,
          lastUpdated: new Date().toISOString(),
        });

        registerCopySnapshot(
          'angkas',
          'Data Angkas',
          `Salin Angkas Penetapan ${year} ke Perubahan ${year}`,
          () => handleUpdateAngkasState(prevSnapshot)
        );
      },
    });
  };

  // Bagi rata 12 bulan otomatis dari Pagu Renja untuk Sub Kegiatan aktif yang Angkasnya masih Rp 0
  const handleAutoFillAngkasFromRenja = (
    year: number,
    tahapan: RenjaTahapanType
  ) => {
    const renjaBucket =
      tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
    const nextAngkasBucket =
      tahapan === 'Penetapan'
        ? { ...angkasState.penetapan }
        : { ...angkasState.perubahan };

    Object.keys(renjaBucket).forEach((rKey) => {
      const rRec = renjaBucket[rKey];
      if (rRec && rRec.year === year && rRec.pagu > 0) {
        const aKey = makeAngkasKey(year, rRec.subkegiatanKode);
        const existingAngkas = nextAngkasBucket[aKey];
        if (!existingAngkas || existingAngkas.total <= 0) {
          const splitMonths = splitPaguEvenlyMonths(rRec.pagu);
          nextAngkasBucket[aKey] = {
            key: aKey,
            year,
            subkegiatanKode: rRec.subkegiatanKode,
            nama: rRec.nama,
            months: splitMonths,
            total: rRec.pagu,
          };
        }
      }
    });

    handleUpdateAngkasState({
      ...angkasState,
      penetapan:
        tahapan === 'Penetapan' ? nextAngkasBucket : angkasState.penetapan,
      perubahan:
        tahapan === 'Perubahan' ? nextAngkasBucket : angkasState.perubahan,
      lastUpdated: new Date().toISOString(),
    });
  };

  // Simpan perubahan 1 subkegiatan pada tahapan tertentu (Penetapan / Perubahan)
  const handleSaveRenjaRecord = (
    tahapan: RenjaTahapanType,
    updatedRecord: RenjaSubkegiatanRecord
  ) => {
    const nowIso = new Date().toISOString();
    const stampedRecord: RenjaSubkegiatanRecord = {
      ...updatedRecord,
      updatedAt: nowIso,
      updatedBy: getAuditActorName(authSession),
    };
    const recordKey = makeRenjaRecordKey(stampedRecord.year, stampedRecord.subkegiatanKode);
    if (tahapan === 'Penetapan') {
      handleUpdateRenjaState({
        ...renjaState,
        penetapan: {
          ...renjaState.penetapan,
          [recordKey]: stampedRecord,
        },
        lastUpdated: nowIso,
      });
    } else {
      handleUpdateRenjaState({
        ...renjaState,
        perubahan: {
          ...renjaState.perubahan,
          [recordKey]: stampedRecord,
        },
        lastUpdated: nowIso,
      });
    }
  };

  // Simpan batch Subkegiatan pada Renja (untuk aksi cepat Nonaktifkan/Aktifkan parent level)
  const handleSaveRenjaRecordsBatch = (
    tahapan: RenjaTahapanType,
    records: RenjaSubkegiatanRecord[]
  ) => {
    const nowIso = new Date().toISOString();
    const actor = getAuditActorName(authSession);
    const currentMap =
      tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
    const nextMap = { ...currentMap };
    records.forEach((rec) => {
      const recordKey = makeRenjaRecordKey(rec.year, rec.subkegiatanKode);
      nextMap[recordKey] = { ...rec, updatedAt: nowIso, updatedBy: actor };
    });

    handleUpdateRenjaState({
      ...renjaState,
      penetapan: tahapan === 'Penetapan' ? nextMap : renjaState.penetapan,
      perubahan: tahapan === 'Perubahan' ? nextMap : renjaState.perubahan,
      lastUpdated: nowIso,
    });
  };

  // Simpan batch Target & Multi-Pengampu Indikator Program / Kegiatan pada Renja
  const handleSaveRenjaMetaBatch = (
    tahapan: RenjaTahapanType,
    records: RenjaIndikatorMetaRecord[]
  ) => {
    const nowIso = new Date().toISOString();
    const actor = getAuditActorName(authSession);
    const currentMeta =
      (tahapan === 'Penetapan'
        ? renjaState.metaPenetapan
        : renjaState.metaPerubahan) || {};
    const nextMeta = { ...currentMeta };

    records.forEach((rec) => {
      nextMeta[rec.key] = { ...rec, updatedAt: nowIso, updatedBy: actor };
    });

    if (tahapan === 'Penetapan') {
      handleUpdateRenjaState({
        ...renjaState,
        metaPenetapan: nextMeta,
        lastUpdated: nowIso,
      });
    } else {
      handleUpdateRenjaState({
        ...renjaState,
        metaPerubahan: nextMeta,
        lastUpdated: nowIso,
      });
    }
  };

  // Simpan 1 record Renaksi pada tahapan tertentu (Penetapan / Perubahan)
  const handleSaveRenaksiRecord = (
    tahapan: RenjaTahapanType,
    record: RenaksiRecord
  ) => {
    if (!isYearRenaksiTargetEditable(periodeSettings, record.year)) return;
    const nowIso = new Date().toISOString();
    const stampedRecord: RenaksiRecord = {
      ...record,
      updatedAt: nowIso,
      updatedBy: getAuditActorName(authSession),
    };
    if (tahapan === 'Penetapan') {
      handleUpdateRenaksiState({
        ...renaksiState,
        penetapan: {
          ...renaksiState.penetapan,
          [stampedRecord.key]: stampedRecord,
        },
        lastUpdated: nowIso,
      });
    } else {
      handleUpdateRenaksiState({
        ...renaksiState,
        perubahan: {
          ...renaksiState.perubahan,
          [stampedRecord.key]: stampedRecord,
        },
        lastUpdated: nowIso,
      });
    }
  };

  // Simpan batch record Renaksi
  const handleSaveRenaksiBatch = (
    tahapan: RenjaTahapanType,
    records: RenaksiRecord[]
  ) => {
    const unlockedRecords = records.filter((rec) =>
      isYearRenaksiTargetEditable(periodeSettings, rec.year)
    );
    if (unlockedRecords.length === 0) return;

    const nowIso = new Date().toISOString();
    const actor = getAuditActorName(authSession);
    const targetMap =
      tahapan === 'Penetapan'
        ? { ...renaksiState.penetapan }
        : { ...renaksiState.perubahan };

    unlockedRecords.forEach((rec) => {
      targetMap[rec.key] = { ...rec, updatedAt: nowIso, updatedBy: actor };
    });

    handleUpdateRenaksiState({
      ...renaksiState,
      penetapan: tahapan === 'Penetapan' ? targetMap : renaksiState.penetapan,
      perubahan: tahapan === 'Perubahan' ? targetMap : renaksiState.perubahan,
      lastUpdated: nowIso,
    });
  };

  // Salin Renaksi Penetapan ke Renaksi Perubahan untuk tahun terpilih
  const handleCopyRenaksiPenetapanToPerubahanYear = (year: number) => {
    setPendingCopyDialog({
      module: 'renaksi',
      moduleLabel: 'Data Renaksi',
      title: `Peringatan: Salin Renaksi Penetapan ${year} ke Perubahan ${year}`,
      description: `Seluruh target triwulanan Renaksi Penetapan Tahun ${year} akan disalin ke tahapan Perubahan Tahun ${year}.`,
      warningNote:
        'Data Renaksi Perubahan yang sudah tersimpan di tahun ini akan ditimpa. Cadangan data sebelumnya disimpan otomatis agar dapat dikembalikan.',
      execute: () => {
        const prevSnapshot: RenaksiDatabaseState = JSON.parse(
          JSON.stringify(renaksiState)
        );
        const nextPerubahan = { ...renaksiState.perubahan };
        Object.keys(renaksiState.penetapan).forEach((key) => {
          const rec = renaksiState.penetapan[key];
          if (rec && rec.year === year) {
            nextPerubahan[key] = { ...rec };
          }
        });

        handleUpdateRenaksiState({
          ...renaksiState,
          perubahan: nextPerubahan,
          lastUpdated: new Date().toISOString(),
        });

        registerCopySnapshot(
          'renaksi',
          'Data Renaksi',
          `Salin Renaksi Penetapan ${year} ke Perubahan ${year}`,
          () => handleUpdateRenaksiState(prevSnapshot)
        );
      },
    });
  };

  // Salin data Renja Penetapan ke Renja Perubahan khusus tahun yang sedang dipilih
  const handleCopyPenetapanToPerubahanYear = (year: number) => {
    setPendingCopyDialog({
      module: 'renja',
      moduleLabel: 'Data Renja',
      title: `Peringatan: Salin Renja Penetapan ${year} ke Perubahan ${year}`,
      description: `Target, pagu, bidang, pengampu, dan formula dari Renja Penetapan Tahun ${year} akan disalin ke Renja Perubahan Tahun ${year}.`,
      warningNote:
        'Data Renja Perubahan yang sudah ada di tahun ini akan ditimpa. Cadangan data sebelumnya disimpan otomatis agar Anda dapat mengembalikannya.',
      execute: () => {
        const prevSnapshot: RenjaDatabaseState = JSON.parse(
          JSON.stringify(renjaState)
        );
        const updatedPerubahan = { ...renjaState.perubahan };
        Object.keys(renjaState.penetapan).forEach((key) => {
          const penRec = renjaState.penetapan[key];
          if (penRec && penRec.year === year) {
            updatedPerubahan[key] = {
              ...penRec,
              pengampuNips: penRec.pengampuNips ? [...penRec.pengampuNips] : [],
              catatan: `Disalin dari Renja Penetapan ${year}`,
            };
          }
        });

        const sourceMeta = renjaState.metaPenetapan || {};
        const updatedMetaPerubahan = { ...(renjaState.metaPerubahan || {}) };
        Object.keys(sourceMeta).forEach((mKey) => {
          const mRec = sourceMeta[mKey];
          if (mRec && mRec.year === year) {
            updatedMetaPerubahan[mKey] = {
              ...mRec,
              pengampuNips: [...(mRec.pengampuNips || [])],
            };
          }
        });

        handleUpdateRenjaState({
          ...renjaState,
          perubahan: updatedPerubahan,
          metaPerubahan: updatedMetaPerubahan,
          lastUpdated: new Date().toISOString(),
        });

        registerCopySnapshot(
          'renja',
          'Data Renja',
          `Salin Renja Penetapan ${year} ke Perubahan ${year}`,
          () => handleUpdateRenjaState(prevSnapshot)
        );
      },
    });
  };

  // Salin pengampu, tipe indikator, dan formula dari Renja Perubahan tahun sebelumnya ke Renja Penetapan tahun target
  const handleCopyPerubahanPrevYearToPenetapan = (targetYear: number) => {
    const prevYear = targetYear - 1;
    setPendingCopyDialog({
      module: 'renja',
      moduleLabel: 'Data Renja',
      title: `Peringatan: Salin Renja Perubahan ${prevYear} ke Penetapan ${targetYear}`,
      description: `Bidang, Pengampu, Tipe Indikator, dan Formula dari Renja Perubahan ${prevYear} akan disalin ke Renja Penetapan ${targetYear}.`,
      warningNote:
        'Pengaturan pengampu & formula yang sudah ada pada Renja Penetapan tahun ini akan ditimpa. Cadangan data sebelumnya disimpan otomatis.',
      execute: () => {
        const prevSnapshot: RenjaDatabaseState = JSON.parse(
          JSON.stringify(renjaState)
        );
        const updatedPenetapan = { ...renjaState.penetapan };
        const updatedMetaPenetapan = { ...(renjaState.metaPenetapan || {}) };

        // Salin Sub Kegiatan
        Object.keys(renjaState.perubahan).forEach((prevKey) => {
          const prevRec = renjaState.perubahan[prevKey];
          if (prevRec && prevRec.year === prevYear) {
            const targetKey = makeRenjaRecordKey(
              targetYear,
              prevRec.subkegiatanKode
            );
            const curTarget = updatedPenetapan[targetKey];
            if (curTarget) {
              updatedPenetapan[targetKey] = {
                ...curTarget,
                bidangId: prevRec.bidangId || '',
                pengampuNip: prevRec.pengampuNip || '',
                pengampuNips: prevRec.pengampuNips
                  ? [...prevRec.pengampuNips]
                  : [],
                tipeIndikator: prevRec.tipeIndikator || 'akumulatif',
                formula: prevRec.formula || 'nilai_tunggal',
              };
            }
          }
        });

        // Salin Meta (Kegiatan, Program, Sasaran, Tujuan)
        const sourceMeta = renjaState.metaPerubahan || {};
        Object.keys(sourceMeta).forEach((prevMKey) => {
          const prevMRec = sourceMeta[prevMKey];
          if (prevMRec && prevMRec.year === prevYear) {
            const targetMKey = makeRenjaMetaKey(
              targetYear,
              prevMRec.level,
              prevMRec.refId
            );
            const curTargetM = updatedMetaPenetapan[targetMKey];
            if (curTargetM) {
              updatedMetaPenetapan[targetMKey] = {
                ...curTargetM,
                bidangId: prevMRec.bidangId || '',
                pengampuNips: prevMRec.pengampuNips
                  ? [...prevMRec.pengampuNips]
                  : [],
                tipeIndikator: prevMRec.tipeIndikator || 'akumulatif',
                formula: prevMRec.formula || 'nilai_tunggal',
              };
            }
          }
        });

        handleUpdateRenjaState({
          ...renjaState,
          penetapan: updatedPenetapan,
          metaPenetapan: updatedMetaPenetapan,
          lastUpdated: new Date().toISOString(),
        });

        registerCopySnapshot(
          'renja',
          'Data Renja',
          `Salin Renja Perubahan ${prevYear} ke Penetapan ${targetYear}`,
          () => handleUpdateRenjaState(prevSnapshot)
        );
      },
    });
  };

  // Tarik proyeksi Target & Pagu dari Data Renstra ke Tahapan Renja tertentu
  const handlePullFromRenstraYear = (tahapan: RenjaTahapanType, year: number) => {
    const targetMap =
      tahapan === 'Penetapan'
        ? { ...renjaState.penetapan }
        : { ...renjaState.perubahan };

    const targetMeta =
      tahapan === 'Penetapan'
        ? { ...(renjaState.metaPenetapan || {}) }
        : { ...(renjaState.metaPerubahan || {}) };

    (renstraState.tujuans || []).forEach((tuj) => {
      tuj.indikatorList.forEach((indTuj) => {
        const itKey = makeRenjaMetaKey(year, 'indikator_tujuan', indTuj.id);
        const existingIt = targetMeta[itKey];
        targetMeta[itKey] = {
          key: itKey,
          year,
          level: 'indikator_tujuan',
          refId: indTuj.id,
          target: indTuj.targets[year] ?? 0,
          satuan: existingIt?.satuan || indTuj.satuan,
          bidangId: existingIt?.bidangId || '',
          pengampuNips: existingIt?.pengampuNips || [],
          tipeIndikator: existingIt?.tipeIndikator || 'akumulatif',
          formula: existingIt?.formula || 'nilai_tunggal',
          isActive: true,
        };

        indTuj.sasarans.forEach((sas) => {
          sas.indikatorList.forEach((indSas) => {
            const isKey = makeRenjaMetaKey(year, 'indikator_sasaran', indSas.id);
            const existingIs = targetMeta[isKey];
            targetMeta[isKey] = {
              key: isKey,
              year,
              level: 'indikator_sasaran',
              refId: indSas.id,
              target: indSas.targets[year] ?? 0,
              satuan: existingIs?.satuan || indSas.satuan,
              bidangId: existingIs?.bidangId || '',
              pengampuNips: existingIs?.pengampuNips || [],
              tipeIndikator: existingIs?.tipeIndikator || 'akumulatif',
              formula: existingIs?.formula || 'nilai_tunggal',
              isActive: true,
            };
          });
        });
      });
    });

    renstraState.programs.forEach((prog) => {
      prog.indikatorList.forEach((ind) => {
        const indMetaKey = makeRenjaMetaKey(year, 'indikator_program', ind.id);
        const existingIndMeta = targetMeta[indMetaKey];
        targetMeta[indMetaKey] = {
          key: indMetaKey,
          year,
          level: 'indikator_program',
          refId: ind.id,
          target: ind.targets[year] ?? 0,
          satuan: existingIndMeta?.satuan || ind.satuan,
          bidangId: existingIndMeta?.bidangId || '',
          pengampuNips: existingIndMeta?.pengampuNips || [],
          tipeIndikator: existingIndMeta?.tipeIndikator || 'akumulatif',
          formula: existingIndMeta?.formula || 'nilai_tunggal',
          isActive: true,
        };

        ind.kegiatans.forEach((keg) => {
          const kegMetaKey = makeRenjaMetaKey(year, 'kegiatan', keg.kode);
          const existingKegMeta = targetMeta[kegMetaKey];
          targetMeta[kegMetaKey] = {
            key: kegMetaKey,
            year,
            level: 'kegiatan',
            refId: keg.kode,
            target: keg.targets[year] ?? 0,
            satuan: existingKegMeta?.satuan || keg.satuan,
            bidangId: existingKegMeta?.bidangId || '',
            pengampuNips: existingKegMeta?.pengampuNips || [],
            tipeIndikator: existingKegMeta?.tipeIndikator || 'akumulatif',
            formula: existingKegMeta?.formula || 'nilai_tunggal',
            isActive: true,
          };

          keg.subkegiatans.forEach((sub) => {
            const key = makeRenjaRecordKey(year, sub.kode);
            const existing = targetMap[key];
            const rPagu = sub.pagu[year] || 0;
            const rTarget = sub.targets[year] ?? 0;

            targetMap[key] = {
              key,
              year,
              subkegiatanKode: sub.kode,
              nama: sub.nama,
              outputSubkegiatan:
                existing?.outputSubkegiatan || sub.outcomeOutput || sub.indikator,
              indikator: sub.indikator,
              satuan: existing?.satuan || sub.satuan,
              target: rTarget,
              pagu: rPagu,
              bidangId: existing?.bidangId || '',
              pengampuNip: existing?.pengampuNip || '',
              pengampuNips: existing?.pengampuNips || [],
              tipeIndikator: existing?.tipeIndikator || 'akumulatif',
              formula: existing?.formula || 'nilai_tunggal',
              isActive: rPagu > 0 || Number(rTarget) > 0,
              catatan: '',
            };
          });
        });
      });
    });

    handleUpdateRenjaState({
      ...renjaState,
      penetapan: tahapan === 'Penetapan' ? targetMap : renjaState.penetapan,
      perubahan: tahapan === 'Perubahan' ? targetMap : renjaState.perubahan,
      metaPenetapan:
        tahapan === 'Penetapan' ? targetMeta : renjaState.metaPenetapan,
      metaPerubahan:
        tahapan === 'Perubahan' ? targetMeta : renjaState.metaPerubahan,
      lastUpdated: new Date().toISOString(),
    });
  };

  // Kosongkan (Set Rp 0 & Kosongkan Pengampu) Tahapan Renja tertentu untuk tahun terpilih
  const handleClearTahapanYear = (tahapan: RenjaTahapanType, year: number) => {
    const targetMap =
      tahapan === 'Penetapan'
        ? { ...renjaState.penetapan }
        : { ...renjaState.perubahan };

    Object.keys(targetMap).forEach((key) => {
      const rec = targetMap[key];
      if (rec && rec.year === year) {
        targetMap[key] = {
          ...rec,
          target: 0,
          pagu: 0,
          bidangId: '',
          pengampuNip: '',
          pengampuNips: [],
          isActive: false,
          catatan: '',
        };
      }
    });

    const targetMeta =
      tahapan === 'Penetapan'
        ? { ...(renjaState.metaPenetapan || {}) }
        : { ...(renjaState.metaPerubahan || {}) };

    Object.keys(targetMeta).forEach((mKey) => {
      const mRec = targetMeta[mKey];
      if (mRec && mRec.year === year) {
        targetMeta[mKey] = {
          ...mRec,
          target: 0,
          bidangId: '',
          pengampuNips: [],
          isActive: false,
        };
      }
    });

    handleUpdateRenjaState({
      ...renjaState,
      penetapan: tahapan === 'Penetapan' ? targetMap : renjaState.penetapan,
      perubahan: tahapan === 'Perubahan' ? targetMap : renjaState.perubahan,
      metaPenetapan:
        tahapan === 'Penetapan' ? targetMeta : renjaState.metaPenetapan,
      metaPerubahan:
        tahapan === 'Perubahan' ? targetMeta : renjaState.metaPerubahan,
      lastUpdated: new Date().toISOString(),
    });
  };

  const handleResetRenjaAll = () => {
    const freshRenja = resetRenjaStorage(
      renstraState.programs,
      masterState.bidangList,
      masterState.pegawaiList,
      true
    );
    setRenjaState(freshRenja);
  };

  const handleExportCSV = () => {
    const csvContent = exportCascadingRenstraToCSV(
      renstraState.programs,
      renstraState.tujuans,
      renstraPeriodMeta.allYears
    );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `Renstra_Cascading_${renstraState.periode.replace(/\s+/g, '_')}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveTujuan = (updatedTujuan: RenstraTujuan) => {
    if (!periodeSettings.renstraAktif) return;

    const currentTujuans = renstraState.tujuans || INITIAL_TUJUAN_DATA;
    const updatedTujuans = currentTujuans.map((t) =>
      t.id === updatedTujuan.id ? updatedTujuan : t
    );

    const cascadedTujuans = recalculateTujuanSasaranPagu(
      updatedTujuans,
      renstraState.programs,
      renstraPeriodMeta.allYears
    );
    handleUpdateRenstraState(
      syncActivePeriodIntoArchive({
        ...renstraState,
        tujuans: cascadedTujuans,
        lastUpdated: new Date().toISOString(),
      })
    );

    setEditingTujuan(null);
  };

  const handleSaveSasaran = (updatedSasaran: RenstraSasaran) => {
    if (!periodeSettings.renstraAktif) return;

    const currentTujuans = renstraState.tujuans || INITIAL_TUJUAN_DATA;
    const updatedTujuans = currentTujuans.map((t) => ({
      ...t,
      indikatorList: t.indikatorList.map((indTuj) => ({
        ...indTuj,
        sasarans: indTuj.sasarans.map((s) =>
          s.id === updatedSasaran.id ? updatedSasaran : s
        ),
      })),
    }));

    const cascadedTujuans = recalculateTujuanSasaranPagu(
      updatedTujuans,
      renstraState.programs,
      renstraPeriodMeta.allYears
    );
    handleUpdateRenstraState(
      syncActivePeriodIntoArchive({
        ...renstraState,
        tujuans: cascadedTujuans,
        lastUpdated: new Date().toISOString(),
      })
    );

    setEditingSasaran(null);
  };

  const handleSaveProgram = (updatedProg: RenstraProgram) => {
    if (!periodeSettings.renstraAktif) return;

    const updatedPrograms = renstraState.programs.map((p) =>
      p.id === updatedProg.id ? updatedProg : p
    );

    const cascaded = recalculateCascadingPagu(
      updatedPrograms,
      renstraPeriodMeta.allYears
    );
    const cascadedTujuans = recalculateTujuanSasaranPagu(
      renstraState.tujuans || INITIAL_TUJUAN_DATA,
      cascaded,
      renstraPeriodMeta.allYears
    );
    handleUpdateRenstraState(
      syncActivePeriodIntoArchive({
        ...renstraState,
        tujuans: cascadedTujuans,
        programs: cascaded,
        lastUpdated: new Date().toISOString(),
      })
    );

    setEditingProgram(null);
  };

  const handleSaveKegiatan = (updatedKeg: RenstraKegiatan) => {
    if (!periodeSettings.renstraAktif) return;

    const updatedPrograms = renstraState.programs.map((p) => ({
      ...p,
      indikatorList: p.indikatorList.map((ind) => ({
        ...ind,
        kegiatans: ind.kegiatans.map((k) =>
          k.id === updatedKeg.id ? updatedKeg : k
        ),
      })),
    }));

    const cascaded = recalculateCascadingPagu(
      updatedPrograms,
      renstraPeriodMeta.allYears
    );
    const cascadedTujuans = recalculateTujuanSasaranPagu(
      renstraState.tujuans || INITIAL_TUJUAN_DATA,
      cascaded,
      renstraPeriodMeta.allYears
    );
    handleUpdateRenstraState(
      syncActivePeriodIntoArchive({
        ...renstraState,
        tujuans: cascadedTujuans,
        programs: cascaded,
        lastUpdated: new Date().toISOString(),
      })
    );

    setEditingKegiatan(null);
  };

  const handleSaveSubkegiatan = (updatedSub: RenstraSubkegiatan) => {
    if (!periodeSettings.renstraAktif) return;

    const updatedPrograms = renstraState.programs.map((p) => ({
      ...p,
      indikatorList: p.indikatorList.map((ind) => ({
        ...ind,
        kegiatans: ind.kegiatans.map((k) => ({
          ...k,
          subkegiatans: k.subkegiatans.map((s) =>
            s.kode === updatedSub.kode ? updatedSub : s
          ),
        })),
      })),
    }));

    const cascaded = recalculateCascadingPagu(
      updatedPrograms,
      renstraPeriodMeta.allYears
    );
    const cascadedTujuans = recalculateTujuanSasaranPagu(
      renstraState.tujuans || INITIAL_TUJUAN_DATA,
      cascaded,
      renstraPeriodMeta.allYears
    );
    handleUpdateRenstraState(
      syncActivePeriodIntoArchive({
        ...renstraState,
        tujuans: cascadedTujuans,
        programs: cascaded,
        lastUpdated: new Date().toISOString(),
      })
    );

    setEditingSubkegiatan(null);
  };

  const yearAccess = periodeSettings.tahunRenja[selectedYear] || {
    penetapanAktif: true,
    perubahanAktif: true,
  };

  const isCurrentPeriodEditable =
    activeTab === 'master'
      ? true
      : activeTab === 'renstra'
      ? periodeSettings.renstraAktif
      : renjaTahapan === 'Penetapan'
      ? yearAccess.penetapanAktif
      : yearAccess.perubahanAktif;

  const handleLoginSuccess = (session: AuthSession) => {
    setAuthSession(session);
    saveAuthSessionToStorage(session);
  };

  const handleLogout = () => {
    setAuthSession(null);
    clearAuthSessionStorage();
  };

  const handleSwitchToPegawaiPortal = () => {
    if (!authSession) return;
    const defaultPreviewNip =
      authSession.pegawaiNip ||
      authSession.previewPegawaiNip ||
      masterState.pegawaiList.find(
        (p) => p.status !== 'Pensiun' && p.status !== 'Tidak Aktif'
      )?.nip;
    if (!defaultPreviewNip) return;

    const next: AuthSession = {
      ...authSession,
      activeViewMode: 'pegawai',
      previewPegawaiNip:
        authSession.role === 'admin' ? defaultPreviewNip : undefined,
    };
    setAuthSession(next);
    saveAuthSessionToStorage(next);
  };

  const handleSwitchToAdminMode = () => {
    if (!authSession || !authSession.canSwitchToAdmin) return;
    const next: AuthSession = {
      ...authSession,
      activeViewMode: 'admin',
    };
    setAuthSession(next);
    saveAuthSessionToStorage(next);
  };

  const handleSelectPreviewPegawai = (nip: string) => {
    if (!authSession || authSession.role !== 'admin') return;
    const next: AuthSession = {
      ...authSession,
      previewPegawaiNip: nip,
    };
    setAuthSession(next);
    saveAuthSessionToStorage(next);
  };

  const handleUpdatePegawaiPassword = (
    pegawaiId: string,
    newPassword: string
  ) => {
    const nextMaster: MasterDataState = {
      ...masterState,
      lastUpdated: new Date().toISOString(),
      pegawaiList: masterState.pegawaiList.map((p) =>
        p.id === pegawaiId ? { ...p, passwordLogin: newPassword } : p
      ),
    };
    handleUpdateMasterState(nextMaster);
  };

  const activeCopySnapshot: CopyUndoSnapshot | undefined =
    activeTab === 'renja' ||
    activeTab === 'renaksi' ||
    activeTab === 'angkas' ||
    activeTab === 'uraian_tugas'
      ? copySnapshots[activeTab]
      : activeTab === 'realisasi_kinerja' || activeTab === 'realisasi_anggaran'
      ? copySnapshots.realisasi
      : undefined;

  if (!authSession) {
    return (
      <LoginView
        pegawaiList={masterState.pegawaiList}
        programCount={renstraState.programs.length}
        isDark={isDark}
        setIsDark={setIsDark}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  if (authSession.activeViewMode === 'pegawai') {
    const targetNip =
      authSession.role === 'admin'
        ? authSession.previewPegawaiNip ||
          masterState.pegawaiList.find(
            (p) => p.status !== 'Pensiun' && p.status !== 'Tidak Aktif'
          )?.nip
        : authSession.pegawaiNip;

    const currentPegawai =
      masterState.pegawaiList.find(
        (p) => normalizeNipKey(p.nip) === normalizeNipKey(targetNip)
      ) || masterState.pegawaiList[0];

    if (currentPegawai) {
      return (
        <PegawaiPortalView
          session={authSession}
          pegawai={currentPegawai}
          pegawaiList={masterState.pegawaiList}
          bidangList={masterState.bidangList}
          satuanList={masterState.satuanList}
          waliKota={masterState.waliKota}
          tujuans={renstraState.tujuans || []}
          programs={renstraState.programs}
          renjaState={renjaState}
          renaksiState={renaksiState}
          angkasState={angkasState}
          realisasiState={realisasiState}
          uraianTugasState={uraianTugasState}
          lkjState={lkjState}
          monitoringState={monitoringState}
          periodeSettings={periodeSettings}
          selectedYear={selectedYear}
          setSelectedYear={setSelectedYear}
          renstraYears={renstraPeriodMeta.allYears}
          defaultLkjPeriode={detectedActivePeriod.lkjPeriode}
          tahapan={renjaTahapan}
          setTahapan={setRenjaTahapan}
          isEditable={
            renjaTahapan === 'Penetapan'
              ? yearAccess.penetapanAktif
              : yearAccess.perubahanAktif
          }
          isDark={isDark}
          setIsDark={setIsDark}
          onSaveRenaksiRecord={handleSaveRenaksiRecord}
          onSaveRealisasiKinerja={handleSaveRealisasiKinerja}
          onSaveUraianTugas={handleSaveUraianTugas}
          onReorderUraianTugas={handleReorderUraianTugas}
          onSaveLkjNarrative={handleSaveLkjNarrative}
          onUpdateMonitoringStatus={handleUpdatePegawaiMonitoringStatus}
          onUpdatePegawaiPassword={handleUpdatePegawaiPassword}
          onSwitchToAdmin={
            authSession.canSwitchToAdmin ? handleSwitchToAdminMode : undefined
          }
          onSelectPreviewPegawai={
            authSession.role === 'admin'
              ? handleSelectPreviewPegawai
              : undefined
          }
          onRefreshCloudData={handlePullFromSupabase}
          isCloudEnabled={supabaseSyncStatus.mode === 'supabase'}
          uiPrefs={uiPrefs}
          onChangeUiPrefs={setUiPrefs}
          onLogout={handleLogout}
        />
      );
    }
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-stone-100/70 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-row transition-colors duration-150">
      {/* Left Sidebar Navigation */}
      <RenstraSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
        isCurrentPeriodEditable={isCurrentPeriodEditable}
        onOpenPeriodeSettings={() => setIsPeriodeModalOpen(true)}
        supabaseStatus={supabaseSyncStatus}
        onOpenSupabaseSettings={() => setIsSupabaseModalOpen(true)}
        onExportCSV={handleExportCSV}
        isDark={isDark}
        setIsDark={setIsDark}
        authDisplayName={authSession.displayName}
        onSwitchToPegawaiPortal={
          masterState.pegawaiList.length > 0
            ? handleSwitchToPegawaiPortal
            : undefined
        }
        onLogout={handleLogout}
      />

      {/* Right Workspace Column */}
      <div className="flex-1 flex flex-col h-screen min-w-0 overflow-hidden">
        <RenstraTopbar
          activeTab={activeTab}
          selectedYear={selectedYear}
          setSelectedYear={setSelectedYear}
          renstraYears={renstraPeriodMeta.allYears}
          renstraPeriodLabel={renstraPeriodMeta.label}
          isCurrentPeriodEditable={isCurrentPeriodEditable}
          onOpenPeriodeSettings={() => setIsPeriodeModalOpen(true)}
          supabaseStatus={supabaseSyncStatus}
          onOpenSupabaseSettings={() => setIsSupabaseModalOpen(true)}
          onRefreshCloudData={handlePullFromSupabase}
          isRefreshingCloud={isRefreshingCloud}
          lastSyncedAt={lastSyncedAt}
          isDark={isDark}
          setIsDark={setIsDark}
          uiPrefs={uiPrefs}
          onChangeUiPrefs={setUiPrefs}
          onExportCSV={handleExportCSV}
          onToggleMobileMenu={() => setIsMobileOpen(true)}
          authDisplayName={authSession.displayName}
          onSwitchToPegawaiPortal={
            masterState.pegawaiList.length > 0
              ? handleSwitchToPegawaiPortal
              : undefined
          }
          onLogout={handleLogout}
        />

        <div className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col">
          <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5">
            {/* Bar Kembalikan Data Sebelumnya (Muncul otomatis setelah salin / ganti data) */}
            {activeCopySnapshot && (
              <div className="mb-4 px-4 py-2.5 rounded-2xl bg-amber-500/12 border border-amber-500/35 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs text-amber-950 dark:text-amber-200 min-w-0">
                  <RotateCcw
                    className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-semibold">
                    Cadangan sebelum{' '}
                    <strong>{activeCopySnapshot.actionLabel}</strong> tersimpan
                    ({activeCopySnapshot.savedAtLabel}).
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      handleRestoreCopySnapshot(activeCopySnapshot.module)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Kembalikan Data Sebelumnya</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCopySnapshots((prev) => {
                        const next = { ...prev };
                        delete next[activeCopySnapshot.module];
                        return next;
                      })
                    }
                    aria-label="Tutup cadangan salin data"
                    className="p-1.5 rounded-lg text-amber-800 dark:text-amber-300 hover:bg-amber-500/20"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* Notifikasi sementara hasil salin / pemulihan data */}
            {copyStatusNotice && (
              <div className="mb-4 px-4 py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-between gap-3 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  {copyStatusNotice}
                </span>
                <button
                  type="button"
                  onClick={() => setCopyStatusNotice('')}
                  aria-label="Tutup notifikasi"
                  className="p-1 rounded-lg hover:bg-emerald-500/20"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
            {/* MENU 0: DASHBOARD & STATISTIK */}
            {activeTab === 'dashboard' && (
              <DashboardView
                selectedYear={selectedYear}
                tahapan={renjaTahapan}
                onChangeTahapan={setRenjaTahapan}
                tujuans={renstraState.tujuans || []}
                programs={renstraState.programs}
                renjaState={renjaState}
                renaksiState={renaksiState}
                angkasState={angkasState}
                realisasiState={realisasiState}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                defaultTw={detectedActivePeriod.tw}
                onNavigateTab={setActiveTab}
              />
            )}

            {/* MENU 1: DATA MASTER */}
            {activeTab === 'master' && (
              <RenstraMasterData
                masterState={masterState}
                onUpdateMasterState={handleUpdateMasterState}
              />
            )}

            {/* MENU 2: DATA RENSTRA */}
            {activeTab === 'renstra' && (
              <RenstraOverview
                tujuans={renstraState.tujuans || []}
                programs={renstraState.programs}
                selectedYear={selectedYear}
                planYears={renstraPeriodMeta.planYears}
                baselineYear={renstraPeriodMeta.baselineYear}
                prevBaselineYear={renstraPeriodMeta.prevBaselineYear}
                periodLabel={renstraPeriodMeta.label}
                periods={renstraState.periods || []}
                activePeriodId={renstraPeriodMeta.id}
                onSwitchPeriod={handleSwitchRenstraPeriod}
                isEditable={periodeSettings.renstraAktif}
                onOpenPeriodeSettings={() => setIsPeriodeModalOpen(true)}
                onEditTujuan={(t) => setEditingTujuan(t)}
                onEditSasaran={(s) => setEditingSasaran(s)}
                onEditProgram={(prog) => setEditingProgram(prog)}
                onEditKegiatan={(keg) => setEditingKegiatan(keg)}
                onEditSubkegiatan={(sub) => setEditingSubkegiatan(sub)}
                onResetRenstra={handleResetRenstra}
              />
            )}

            {/* MENU 3: DATA RENJA (Dengan Toggle Penetapan / Perubahan di Halaman) */}
            {activeTab === 'renja' && (
              <RenjaView
                tahapan={renjaTahapan}
                onChangeTahapan={setRenjaTahapan}
                tujuans={renstraState.tujuans || []}
                programs={renstraState.programs}
                renjaState={renjaState}
                selectedYear={selectedYear}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                isEditable={
                  renjaTahapan === 'Penetapan'
                    ? yearAccess.penetapanAktif
                    : yearAccess.perubahanAktif
                }
                onOpenPeriodeSettings={() => setIsPeriodeModalOpen(true)}
                onSaveRenjaRecord={handleSaveRenjaRecord}
                onSaveRenjaRecordsBatch={handleSaveRenjaRecordsBatch}
                onSaveRenjaMetaBatch={handleSaveRenjaMetaBatch}
                onCopyPenetapanToPerubahanYear={handleCopyPenetapanToPerubahanYear}
                onCopyPerubahanPrevYearToPenetapan={handleCopyPerubahanPrevYearToPenetapan}
                onPullFromRenstraYear={handlePullFromRenstraYear}
                onClearTahapanYear={handleClearTahapanYear}
                onResetRenjaAll={handleResetRenjaAll}
              />
            )}

            {/* MENU 4: DATA RENAKSI (Berdasarkan Data Aktif / Pagu > 0 Renja Penetapan & Perubahan) */}
            {activeTab === 'renaksi' && (
              <RenaksiView
                tahapan={renjaTahapan}
                onChangeTahapan={setRenjaTahapan}
                tujuans={renstraState.tujuans || []}
                programs={renstraState.programs}
                renjaState={renjaState}
                renaksiState={renaksiState}
                selectedYear={selectedYear}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                isEditable={
                  renjaTahapan === 'Penetapan'
                    ? yearAccess.penetapanAktif
                    : yearAccess.perubahanAktif
                }
                isRenaksiTargetEditable={isYearRenaksiTargetEditable(
                  periodeSettings,
                  selectedYear
                )}
                onOpenPeriodeSettings={() => setIsPeriodeModalOpen(true)}
                onSaveRenaksiRecord={handleSaveRenaksiRecord}
                onSaveRenaksiBatch={handleSaveRenaksiBatch}
                onCopyRenaksiPenetapanToPerubahanYear={
                  handleCopyRenaksiPenetapanToPerubahanYear
                }
                onSwitchToRenja={() => setActiveTab('renja')}
              />
            )}

            {/* MENU 5: DATA ANGKAS (Anggaran Kas Penetapan & Perubahan) */}
            {activeTab === 'angkas' && (
              <AngkasView
                programs={renstraState.programs}
                renjaState={renjaState}
                angkasState={angkasState}
                selectedYear={selectedYear}
                onSelectYear={setSelectedYear}
                tahapan={renjaTahapan}
                onSelectTahapan={setRenjaTahapan}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                onSaveAngkasRecord={handleSaveAngkasRecord}
                onImportAngkasRows={handleImportAngkasRows}
                onCopyPenetapanToPerubahan={
                  handleCopyAngkasPenetapanToPerubahanYear
                }
                onAutoFillFromRenja={handleAutoFillAngkasFromRenja}
                periodeSettings={periodeSettings}
                onOpenPeriodeModal={() => setIsPeriodeModalOpen(true)}
              />
            )}

            {(activeTab === 'realisasi_kinerja' ||
              activeTab === 'realisasi_anggaran') && (
              <RealisasiView
                lockedMode={
                  activeTab === 'realisasi_kinerja' ? 'kinerja' : 'anggaran'
                }
                defaultTw={detectedActivePeriod.tw}
                tahapan={renjaTahapan}
                onChangeTahapan={setRenjaTahapan}
                tujuans={renstraState.tujuans || []}
                programs={renstraState.programs}
                renjaState={renjaState}
                renaksiState={renaksiState}
                angkasState={angkasState}
                realisasiState={realisasiState}
                selectedYear={selectedYear}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                isEditable={
                  renjaTahapan === 'Penetapan'
                    ? yearAccess.penetapanAktif
                    : yearAccess.perubahanAktif
                }
                twAktif={getYearTwAccess(periodeSettings, selectedYear)}
                onOpenPeriodeSettings={() => setIsPeriodeModalOpen(true)}
                onSaveRealisasiKinerja={handleSaveRealisasiKinerja}
                onSaveRealisasiAnggaranBulan={handleSaveRealisasiAnggaranBulan}
                onDeleteRealisasiAnggaranBulan={
                  handleDeleteRealisasiAnggaranBulan
                }
                onResetRealisasiAnggaranYear={handleResetRealisasiAnggaranYear}
                onCopyRealisasiKinerjaPenetapanToPerubahanYear={
                  handleCopyRealisasiKinerjaPenetapanToPerubahanYear
                }
                onSwitchToRenja={() => setActiveTab('renja')}
              />
            )}

            {/* MENU 6B: MONITORING & VERIFIKASI PEGAWAI */}
            {activeTab === 'monitoring_pegawai' && (
              <MonitoringPegawaiView
                tujuans={renstraState.tujuans || []}
                programs={renstraState.programs}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                waliKota={masterState.waliKota}
                renjaState={renjaState}
                renaksiState={renaksiState}
                angkasState={angkasState}
                realisasiState={realisasiState}
                uraianTugasState={uraianTugasState}
                lkjState={lkjState}
                periodeSettings={periodeSettings}
                monitoringState={monitoringState}
                selectedYear={selectedYear}
                defaultLkjPeriode={detectedActivePeriod.lkjPeriode}
                tahapan={renjaTahapan}
                onChangeTahapan={setRenjaTahapan}
                onUpdateStatus={handleUpdatePegawaiMonitoringStatus}
                onSaveLkjNarrative={handleSaveLkjNarrative}
              />
            )}

            {/* MENU 7: URAIAN TUGAS NON-P3KPW (Individu & Tim Kerja di Luar Pohon Kinerja) */}
            {activeTab === 'uraian_tugas' && (
              <UraianTugasView
                pageMode="reguler"
                tahapan={renjaTahapan}
                onChangeTahapan={setRenjaTahapan}
                onCopyPenetapanToPerubahan={
                  handleCopyUraianTugasPenetapanToPerubahan
                }
                selectedYear={selectedYear}
                uraianTugasState={uraianTugasState}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                satuanList={masterState.satuanList}
                isEditable={
                  renjaTahapan === 'Penetapan'
                    ? yearAccess.penetapanAktif
                    : yearAccess.perubahanAktif
                }
                periodeSettings={periodeSettings}
                twAktif={getYearTwAccess(periodeSettings, selectedYear)}
                onOpenPeriodeSettings={() => setIsPeriodeModalOpen(true)}
                onSaveItem={handleSaveUraianTugas}
                onReorderItems={handleReorderUraianTugas}
                onDeleteItem={handleDeleteUraianTugas}
                onImportItems={handleImportUraianTugas}
                onCopyFromPrevYear={handleCopyUraianTugasFromPrevYear}
              />
            )}

            {/* MENU 7B: URAIAN TUGAS P3KPW (PK Penetapan saja, Jenis JAN - SEP dan OKT - DES) */}
            {activeTab === 'uraian_tugas_p3kpw' && (
              <UraianTugasView
                pageMode="p3kpw"
                tahapan="Penetapan"
                selectedYear={selectedYear}
                uraianTugasState={uraianTugasState}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                satuanList={masterState.satuanList}
                isEditable={yearAccess.penetapanAktif}
                periodeSettings={periodeSettings}
                twAktif={getYearTwAccess(periodeSettings, selectedYear)}
                onOpenPeriodeSettings={() => setIsPeriodeModalOpen(true)}
                onSaveItem={handleSaveUraianTugas}
                onReorderItems={handleReorderUraianTugas}
                onDeleteItem={handleDeleteUraianTugas}
                onImportItems={handleImportUraianTugas}
                onCopyFromPrevYear={handleCopyUraianTugasFromPrevYear}
              />
            )}

            {/* MENU 8: PREVIEW & CETAK DOKUMEN SAKIP (RKT, RKO, RENAKSI, PK, LKJ) */}
            {activeTab === 'dokumen_rkt' && (
              <DokumenRktPreviewView
                selectedYear={selectedYear}
                tahapan={renjaTahapan}
                tujuans={renstraState.tujuans || []}
                programs={renstraState.programs}
                renjaState={renjaState}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                waliKota={masterState.waliKota}
              />
            )}

            {activeTab === 'dokumen_rko' && (
              <DokumenRkoPreviewView
                selectedYear={selectedYear}
                tahapan={renjaTahapan}
                onChangeTahapan={setRenjaTahapan}
                tujuans={renstraState.tujuans || []}
                programs={renstraState.programs}
                renjaState={renjaState}
                renaksiState={renaksiState}
                angkasState={angkasState}
                realisasiState={realisasiState}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                waliKota={masterState.waliKota}
              />
            )}

            {activeTab === 'dokumen_renaksi' && (
              <DokumenRenaksiPreviewView
                selectedYear={selectedYear}
                tahapan={renjaTahapan}
                onChangeTahapan={setRenjaTahapan}
                tujuans={renstraState.tujuans || []}
                programs={renstraState.programs}
                renjaState={renjaState}
                renaksiState={renaksiState}
                realisasiState={realisasiState}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                waliKota={masterState.waliKota}
              />
            )}

            {activeTab === 'dokumen_pk' && (
              <DokumenPkPreviewView
                selectedYear={selectedYear}
                tahapan={renjaTahapan}
                onChangeTahapan={setRenjaTahapan}
                tujuans={renstraState.tujuans || []}
                programs={renstraState.programs}
                renjaState={renjaState}
                renaksiState={renaksiState}
                angkasState={angkasState}
                realisasiState={realisasiState}
                uraianTugasState={uraianTugasState}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                waliKota={masterState.waliKota}
                defaultTanggalIso={
                  periodeSettings.tahunRenja[selectedYear]?.pkDefaultTanggalIso
                }
              />
            )}

            {activeTab === 'dokumen_lkj' && (
              <DokumenLkjPreviewView
                selectedYear={selectedYear}
                tahapan={renjaTahapan}
                defaultPeriode={detectedActivePeriod.lkjPeriode}
                onChangeTahapan={setRenjaTahapan}
                tujuans={renstraState.tujuans || []}
                programs={renstraState.programs}
                renjaState={renjaState}
                renaksiState={renaksiState}
                angkasState={angkasState}
                realisasiState={realisasiState}
                uraianTugasState={uraianTugasState}
                lkjState={lkjState}
                bidangList={masterState.bidangList}
                pegawaiList={masterState.pegawaiList}
                waliKota={masterState.waliKota}
                defaultTanggalIsoByPeriode={
                  periodeSettings.tahunRenja[selectedYear]?.lkjDefaultTanggalIso
                }
                onSaveLkjNarrative={handleSaveLkjNarrative}
              />
            )}
          </main>
        </div>
      </div>

      {/* Modal Edit Target Tujuan (Data Renstra) */}
      {editingTujuan && (
        <RenstraTargetParentEditorModal
          mode="tujuan"
          tujuan={editingTujuan}
          renstraYears={renstraPeriodMeta.allYears}
          onClose={() => setEditingTujuan(null)}
          onSaveTujuan={handleSaveTujuan}
        />
      )}

      {/* Modal Edit Target Sasaran & IKU Renstra (Data Renstra) */}
      {editingSasaran && (
        <RenstraTargetParentEditorModal
          mode="sasaran"
          sasaran={editingSasaran}
          programs={renstraState.programs}
          renstraYears={renstraPeriodMeta.allYears}
          onClose={() => setEditingSasaran(null)}
          onSaveSasaran={handleSaveSasaran}
        />
      )}

      {/* Modal Edit Target Program (Data Renstra) */}
      {editingProgram && (
        <RenstraTargetParentEditorModal
          mode="program"
          program={editingProgram}
          renstraYears={renstraPeriodMeta.allYears}
          onClose={() => setEditingProgram(null)}
          onSaveProgram={handleSaveProgram}
        />
      )}

      {/* Modal Edit Target Kegiatan (Data Renstra) */}
      {editingKegiatan && (
        <RenstraTargetParentEditorModal
          mode="kegiatan"
          kegiatan={editingKegiatan}
          renstraYears={renstraPeriodMeta.allYears}
          onClose={() => setEditingKegiatan(null)}
          onSaveKegiatan={handleSaveKegiatan}
        />
      )}

      {/* Modal Edit Target & Pagu Subkegiatan (Data Renstra) */}
      {editingSubkegiatan && (
        <RenstraEditorModal
          subkegiatan={editingSubkegiatan}
          renstraYears={renstraPeriodMeta.allYears}
          onClose={() => setEditingSubkegiatan(null)}
          onSave={handleSaveSubkegiatan}
        />
      )}

      {/* Modal Pengaturan Periode Aktif */}
      {isPeriodeModalOpen && (
        <PeriodeSettingsModal
          periodeSettings={periodeSettings}
          selectedYear={selectedYear}
          renstraYears={renstraPeriodMeta.allYears}
          renstraPeriodLabel={renstraPeriodMeta.label}
          renstraPeriods={renstraState.periods || []}
          activeRenstraPeriodId={renstraPeriodMeta.id}
          onSwitchRenstraPeriod={handleSwitchRenstraPeriod}
          onCreateRenstraPeriod={handleCreateRenstraPeriod}
          onUpdatePeriodeSettings={handleUpdatePeriodeSettings}
          onClose={() => setIsPeriodeModalOpen(false)}
        />
      )}

      {/* Modal Pengaturan & Sinkronisasi Database Supabase */}
      {isSupabaseModalOpen && (
        <SupabaseSettingsModal
          syncStatus={supabaseSyncStatus}
          onClose={() => setIsSupabaseModalOpen(false)}
          onPushFullData={handlePushFullDataToSupabase}
          onPullFromCloud={handlePullFromSupabase}
        />
      )}

      {/* Pop-Up Peringatan Salin Data (Esc / X only) */}
      {pendingCopyDialog && (
        <ModalPortal
          onClose={() => setPendingCopyDialog(null)}
          maxWidthClass="max-w-lg"
          ariaLabelledBy="copy-warning-modal-title"
        >
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2
                id="copy-warning-modal-title"
                className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100 leading-snug"
              >
                {pendingCopyDialog.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setPendingCopyDialog(null)}
              aria-label="Tutup pop-up peringatan salin data"
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-5 space-y-3.5 text-xs">
            <p className="text-zinc-800 dark:text-zinc-200 leading-relaxed font-medium">
              {pendingCopyDialog.description}
            </p>
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 leading-relaxed">
              {pendingCopyDialog.warningNote}
            </div>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingCopyDialog(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = pendingCopyDialog;
                  setPendingCopyDialog(null);
                  action.execute();
                  showCopyStatusNotice(
                    `${action.moduleLabel} berhasil disalin. Klik "Kembalikan Data Sebelumnya" di atas jika ingin membatalkan.`
                  );
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white transition-colors"
              >
                Ya, Lanjutkan Salin Data
              </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
