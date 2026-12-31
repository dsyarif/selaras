/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Printer,
  FileDown,
  Tag,
  Calendar,
  UserCheck,
  Edit3,
  Save,
  CheckCircle2,
  Maximize2,
  Minimize2,
  AlignCenter,
  AlignLeft,
  Copy,
  Info,
  ListOrdered,
  AlignJustify,
  Layers,
  PanelLeft,
  X,
} from 'lucide-react';
import {
  MasterBidang,
  MasterPegawai,
  MasterWaliKota,
} from '../types/master';
import {
  AngkasDatabaseState,
  LkjDatabaseState,
  LkjNarrativeRecord,
  LkjPeriodeType,
  P3kpwPeriodeType,
  RealisasiDatabaseState,
  RenaksiDatabaseState,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
  SignatureAlignType,
  UraianTugasDatabaseState,
} from '../types/renstra';
import {
  loadTtdAlignPreference,
  saveTtdAlignPreference,
} from '../utils/uiPreferences';
import { DEFAULT_WALI_KOTA } from '../utils/masterData';
import { computeAllRealisasiRows } from '../utils/realisasiData';
import { nipListIncludes } from '../utils/authSession';
import {
  getP3kpwPeriodeType,
  isP3kpwRecord,
  matchesUraianTugasYear,
} from '../utils/uraianTugasData';
import {
  buildDokumenLkjModel,
  LKJ_PERIODE_META,
  makeLkjRecordKey,
  parseTupoksiBlocks,
  resolveEffectiveLkjNarrative,
} from '../utils/dokumenLkjData';
import {
  buildDokumenLkjHtmlDocument,
  buildLkjFrontMatterLists,
  downloadDokumenLkjDocx,
  printDokumenLkjPdf,
} from '../utils/dokumenLkjDocx';
import { SearchablePegawaiSelect } from './SearchablePegawaiSelect';
import { A4_PORTRAIT_WIDTH_PX } from './A4SheetViewport';

interface DokumenLkjPreviewViewProps {
  selectedYear: number;
  tahapan: RenjaTahapanType;
  defaultPeriode?: LkjPeriodeType;
  onChangeTahapan?: (tahapan: RenjaTahapanType) => void;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  angkasState: AngkasDatabaseState;
  realisasiState: RealisasiDatabaseState;
  uraianTugasState: UraianTugasDatabaseState;
  lkjState: LkjDatabaseState;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  waliKota?: MasterWaliKota;
  defaultTanggalIsoByPeriode?: Partial<Record<LkjPeriodeType, string>>;
  onSaveLkjNarrative: (record: LkjNarrativeRecord) => void;
  lockedPegawai?: MasterPegawai;
  /** Callback saat periode TW pada pratinjau LKj diubah (agar Portal Pegawai sinkron status verifikasi). */
  onPeriodeChange?: (periode: LkjPeriodeType) => void;
  /** Bila true, tombol unduh PDF & Word dikunci (mis. belum Terverifikasi). */
  isDownloadLocked?: boolean;
  downloadLockMessage?: string;
  /** Bila true, tombol Edit Narasi LKj dikunci (mis. status bukan Draf). */
  isNarrativeLocked?: boolean;
  narrativeLockMessage?: string;
}

function formatPct(val: number | null): string {
  if (val === null || Number.isNaN(val)) return '-';
  const rounded = Math.round(val * 100) / 100;
  return `${String(rounded)}%`;
}

export const DokumenLkjPreviewView: React.FC<DokumenLkjPreviewViewProps> = ({
  selectedYear,
  tahapan,
  defaultPeriode = 'tw1',
  onChangeTahapan,
  tujuans,
  programs,
  renjaState,
  renaksiState,
  angkasState,
  realisasiState,
  uraianTugasState,
  lkjState,
  bidangList,
  pegawaiList,
  waliKota,
  defaultTanggalIsoByPeriode,
  onSaveLkjNarrative,
  lockedPegawai,
  onPeriodeChange,
  isDownloadLocked = false,
  downloadLockMessage = 'Dokumen hanya dapat diunduh setelah berstatus Terverifikasi oleh Admin.',
  isNarrativeLocked = false,
  narrativeLockMessage = 'Narasi dikunci karena status TW bukan Draf.',
}) => {
  const activePegawaiList = useMemo(
    () =>
      [...pegawaiList]
        .filter((p) => p.status !== 'Pensiun' && p.status !== 'Tidak Aktif')
        .sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
    [pegawaiList]
  );

  const safeDefaultPeriode: LkjPeriodeType =
    defaultPeriode === 'tahunan' ? 'tw4' : defaultPeriode;

  const [selectedPegawaiId, setSelectedPegawaiId] = useState<string>(
    lockedPegawai?.id || activePegawaiList[0]?.id || ''
  );
  const [periode, setPeriode] = useState<LkjPeriodeType>(safeDefaultPeriode);
  const [periodeTouched, setPeriodeTouched] = useState<boolean>(false);

  useEffect(() => {
    if (!periodeTouched) {
      setPeriode(safeDefaultPeriode);
    }
  }, [safeDefaultPeriode, periodeTouched]);

  const adminDateForPeriode = defaultTanggalIsoByPeriode?.[periode] || '';
  const isDateLockedByAdmin = Boolean(lockedPegawai && adminDateForPeriode);
  const [tanggalIso, setTanggalIso] = useState<string>(
    adminDateForPeriode ||
      `${selectedYear}-${LKJ_PERIODE_META[safeDefaultPeriode].defaultTanggalSuffix}`
  );
  const [includeAnchor, setIncludeAnchor] = useState<boolean>(true);
  const [anchorPihakPertama, setAnchorPihakPertama] =
    useState<string>('${ttd_pengirim1}');
  const [anchorPihakKedua, setAnchorPihakKedua] =
    useState<string>('${ttd_pengirim2}');
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(false);
  const [saveToast, setSaveToast] = useState<string>('');
  const [isDownloadingDocx, setIsDownloadingDocx] = useState<boolean>(false);
  const [zoomMode, setZoomMode] = useState<'fit' | 'actual'>('fit');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const previewHostRef = useRef<HTMLDivElement | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);
  const [previewHostWidth, setPreviewHostWidth] = useState<number>(A4_PORTRAIT_WIDTH_PX);
  const [iframeHeight, setIframeHeight] = useState<number>(1123 * 6);
  const [dynamicTocMap, setDynamicTocMap] = useState<Record<string, string>>({});
  const [dynamicPageCount, setDynamicPageCount] = useState<number>(0);
  const [isNavPaneOpen, setIsNavPaneOpen] = useState<boolean>(true);
  const [activeNavTarget, setActiveNavTarget] = useState<string>('kata-pengantar');
  const [ttdAlign, setTtdAlign] = useState<SignatureAlignType>(() =>
    loadTtdAlignPreference()
  );
  const [p3kpwPeriode, setP3kpwPeriode] = useState<P3kpwPeriodeType>('jan_sep');
  const [p3kpwPeriodeTouched, setP3kpwPeriodeTouched] =
    useState<boolean>(false);

  const handleChangeTtdAlign = (next: SignatureAlignType) => {
    setTtdAlign(next);
    saveTtdAlignPreference(next);
  };

  const resolvedWaliKota = waliKota || DEFAULT_WALI_KOTA;

  const activePegawai = useMemo(() => {
    if (lockedPegawai) return lockedPegawai;
    return (
      activePegawaiList.find((p) => p.id === selectedPegawaiId) ||
      activePegawaiList[0] ||
      null
    );
  }, [lockedPegawai, activePegawaiList, selectedPegawaiId]);

  const isPegawaiP3kpw = activePegawai?.statusKepegawaian === 'P3KPW';
  const effectiveTahapan: RenjaTahapanType = isPegawaiP3kpw
    ? 'Penetapan'
    : tahapan;

  useEffect(() => {
    setP3kpwPeriodeTouched(false);
  }, [activePegawai?.nip, selectedYear]);

  useEffect(() => {
    if (!isPegawaiP3kpw || !activePegawai || p3kpwPeriodeTouched) return;
    const p3Items = (uraianTugasState.items || []).filter(
      (item) =>
        item &&
        item.isActive !== false &&
        matchesUraianTugasYear(item, selectedYear) &&
        isP3kpwRecord(item) &&
        nipListIncludes(item.pengampuNips, activePegawai.nip)
    );
    const hasOktDes = p3Items.some(
      (it) => getP3kpwPeriodeType(it) === 'okt_des'
    );
    const hasJanSep = p3Items.some(
      (it) => getP3kpwPeriodeType(it) === 'jan_sep'
    );
    if (!hasJanSep && hasOktDes) {
      setP3kpwPeriode('okt_des');
    } else {
      setP3kpwPeriode('jan_sep');
    }
  }, [
    isPegawaiP3kpw,
    activePegawai,
    uraianTugasState.items,
    selectedYear,
    p3kpwPeriodeTouched,
  ]);

  const narrativeKey = activePegawai
    ? makeLkjRecordKey(selectedYear, periode, activePegawai.nip)
    : '';
  const narrativeResolution = useMemo(() => {
    if (!activePegawai) {
      return {
        record: undefined,
        ownRecord: undefined,
        inheritedFromPeriode: undefined,
        previousAvailablePeriode: undefined,
      };
    }
    return resolveEffectiveLkjNarrative(
      lkjState.records,
      selectedYear,
      periode,
      activePegawai.nip
    );
  }, [lkjState.records, selectedYear, periode, activePegawai]);

  const storedNarrative = narrativeResolution.record;
  const ownNarrative = narrativeResolution.ownRecord;
  const inheritedFromPeriode = narrativeResolution.inheritedFromPeriode;
  const previousAvailablePeriode = narrativeResolution.previousAvailablePeriode;

  // Draft narrative form states
  const [draftTupoksi, setDraftTupoksi] = useState<string>('');
  const [draftPendukung, setDraftPendukung] = useState<string>('');
  const [draftPenghambat, setDraftPenghambat] = useState<string>('');
  const [draftUpaya, setDraftUpaya] = useState<string>('');
  const [draftEfisiensi, setDraftEfisiensi] = useState<string>('');
  const [draftRekomendasi, setDraftRekomendasi] = useState<string>('');

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  useEffect(() => {
    if (isDateLockedByAdmin && adminDateForPeriode) {
      setTanggalIso(adminDateForPeriode);
    } else {
      setTanggalIso(
        ownNarrative?.tanggalIso ||
          adminDateForPeriode ||
          `${selectedYear}-${LKJ_PERIODE_META[periode].defaultTanggalSuffix}`
      );
    }
    setDraftTupoksi(
      storedNarrative?.tugasPokokFungsi ||
        activePegawai?.tugasPokokFungsi ||
        ''
    );
    setDraftPendukung(storedNarrative?.faktorPendukung || '');
    setDraftPenghambat(storedNarrative?.faktorPenghambat || '');
    setDraftUpaya(storedNarrative?.upayaTindakLanjut || '');
    setDraftEfisiensi(storedNarrative?.alasanEfisiensi || '');
    setDraftRekomendasi(storedNarrative?.rekomendasi || '');
  }, [
    narrativeKey,
    selectedYear,
    periode,
    adminDateForPeriode,
    isDateLockedByAdmin,
    ownNarrative,
    storedNarrative,
    activePegawai?.tugasPokokFungsi,
  ]);

  const computedRealisasi = useMemo(
    () =>
      computeAllRealisasiRows({
        selectedYear,
        tahapan: effectiveTahapan,
        tujuans,
        programs,
        renjaState,
        renaksiState,
        angkasState,
        realisasiState,
        bidangList,
        pegawaiList,
      }),
    [
      selectedYear,
      effectiveTahapan,
      tujuans,
      programs,
      renjaState,
      renaksiState,
      angkasState,
      realisasiState,
      bidangList,
      pegawaiList,
    ]
  );

  // Gabungkan draft yang sedang diketik ke model preview secara real-time
  const liveNarrative = useMemo<LkjNarrativeRecord | undefined>(() => {
    if (!activePegawai) return undefined;
    return {
      key: narrativeKey,
      year: selectedYear,
      periode,
      pegawaiNip: activePegawai.nip,
      tugasPokokFungsi: draftTupoksi,
      faktorPendukung: draftPendukung,
      faktorPenghambat: draftPenghambat,
      upayaTindakLanjut: draftUpaya,
      alasanEfisiensi: draftEfisiensi,
      rekomendasi: draftRekomendasi,
      tanggalIso,
      updatedAt: storedNarrative?.updatedAt || new Date().toISOString(),
    };
  }, [
    activePegawai,
    narrativeKey,
    selectedYear,
    periode,
    draftTupoksi,
    draftPendukung,
    draftPenghambat,
    draftUpaya,
    draftEfisiensi,
    draftRekomendasi,
    tanggalIso,
    storedNarrative?.updatedAt,
  ]);

  const lkjModel = useMemo(() => {
    if (!activePegawai) return null;
    return buildDokumenLkjModel({
      pegawai: activePegawai,
      pegawaiList,
      bidangList,
      waliKota: resolvedWaliKota,
      programs,
      renjaState,
      angkasState,
      realisasiState,
      computedRealisasi,
      uraianTugasState,
      narrative: liveNarrative,
      selectedYear,
      periode,
      tahapan: effectiveTahapan,
      p3kpwPeriode,
      tanggalIso,
      includeUraianTugas: true,
      ttdAlign,
      includeAnchor,
      anchorPihakPertama,
      anchorPihakKedua,
    });
  }, [
    activePegawai,
    pegawaiList,
    bidangList,
    resolvedWaliKota,
    programs,
    renjaState,
    angkasState,
    realisasiState,
    computedRealisasi,
    uraianTugasState,
    liveNarrative,
    selectedYear,
    periode,
    effectiveTahapan,
    p3kpwPeriode,
    tanggalIso,
    ttdAlign,
    includeAnchor,
    anchorPihakPertama,
    anchorPihakKedua,
  ]);

  const tupoksiStats = useMemo(() => {
    const blocks = parseTupoksiBlocks(draftTupoksi || '');
    if (!draftTupoksi.trim()) return { paraCount: 0, numCount: 0 };
    return {
      paraCount: blocks.filter((b) => b.kind === 'paragraph').length,
      numCount: blocks.filter((b) => b.kind === 'numbered').length,
    };
  }, [draftTupoksi]);

  const handleCopyFromPreviousPeriode = () => {
    if (!activePegawai || !previousAvailablePeriode) return;
    const prevKey = makeLkjRecordKey(
      selectedYear,
      previousAvailablePeriode,
      activePegawai.nip
    );
    const prevRec = lkjState.records[prevKey];
    if (!prevRec) return;
    setDraftTupoksi(
      prevRec.tugasPokokFungsi || activePegawai.tugasPokokFungsi || ''
    );
    setDraftPendukung(prevRec.faktorPendukung || '');
    setDraftPenghambat(prevRec.faktorPenghambat || '');
    setDraftUpaya(prevRec.upayaTindakLanjut || '');
    setDraftEfisiensi(prevRec.alasanEfisiensi || '');
    setDraftRekomendasi(prevRec.rekomendasi || '');
    setSaveToast(
      `Narasi disalin ulang dari ${LKJ_PERIODE_META[previousAvailablePeriode].label}. Klik "Simpan Narasi" untuk menyimpan.`
    );
    window.setTimeout(() => setSaveToast(''), 4000);
  };

  const handleFormatTupoksiParagraph = () => {
    const lines = draftTupoksi
      .split(/\r?\n/)
      .map((l) => l.replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setDraftTupoksi(
        `Melaksanakan tugas pokok sebagai ${activePegawai?.jabatan || 'pegawai'} sesuai ketentuan peraturan perundang-undangan.`
      );
      return;
    }
    setDraftTupoksi(lines.join('\n'));
  };

  const handleFormatTupoksiNumbered = () => {
    const lines = draftTupoksi
      .split(/\r?\n/)
      .map((l) => l.replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setDraftTupoksi(
        '1. Melaksanakan penyusunan dan pengelolaan dokumen administrasi.\n2. Melaksanakan evaluasi dan pelaporan capaian kinerja.'
      );
      return;
    }
    setDraftTupoksi(lines.map((l, idx) => `${idx + 1}. ${l}`).join('\n'));
  };

  const handleFormatTupoksiCombined = () => {
    const lines = draftTupoksi
      .split(/\r?\n/)
      .map((l) => l.replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean);
    if (lines.length <= 1) {
      const intro =
        lines[0] ||
        `Dalam melaksanakan kedudukan sebagai ${activePegawai?.jabatan || 'pegawai'}, tugas pokok dan fungsi yang dijalankan meliputi:`;
      setDraftTupoksi(
        `${intro}\n1. Perumusan dan pelaksanaan kegiatan sesuai target kinerja.\n2. Pemantauan, evaluasi, serta penyusunan laporan pelaksanaan tugas.`
      );
      return;
    }
    const [intro, ...points] = lines;
    setDraftTupoksi(
      `${intro}\n${points.map((p, idx) => `${idx + 1}. ${p}`).join('\n')}`
    );
  };

  const handleAppendTupoksiPoint = () => {
    const lines = draftTupoksi.split(/\r?\n/).filter((l) => l.trim().length > 0);
    let maxNum = 0;
    lines.forEach((l) => {
      const m = l.trim().match(/^(\d+)[.)]\s+/);
      if (m) {
        maxNum = Math.max(maxNum, Number(m[1]) || 0);
      }
    });
    const nextNum = maxNum + 1;
    const prefix = draftTupoksi.trim() ? `${draftTupoksi.trimEnd()}\n` : '';
    setDraftTupoksi(`${prefix}${nextNum}. `);
  };

  const handleSaveNarrative = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveNarrative) return;
    onSaveLkjNarrative({
      ...liveNarrative,
      tanggalIso:
        isDateLockedByAdmin && adminDateForPeriode
          ? adminDateForPeriode
          : tanggalIso,
      updatedAt: new Date().toISOString(),
    });
    setIsEditorOpen(false);
    setSaveToast(
      `Narasi LKj ${LKJ_PERIODE_META[periode].label} ${selectedYear} berhasil disimpan.`
    );
    window.setTimeout(() => setSaveToast(''), 4000);
  };

  const navOutlineItems = useMemo(() => {
    if (!lkjModel) return [];
    const lists = buildLkjFrontMatterLists(lkjModel, dynamicTocMap);
    return lists.daftarIsi;
  }, [lkjModel, dynamicTocMap]);

  const handleJumpToSection = (tocTarget?: string) => {
    if (!tocTarget) return;
    setActiveNavTarget(tocTarget);
    const iframe = previewIframeRef.current;
    const doc = iframe?.contentDocument;
    if (!iframe || !doc) return;
    const targetEl = doc.querySelector(`[data-toc-id="${tocTarget}"]`) as HTMLElement | null;
    if (!targetEl) return;
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const prevBg = targetEl.style.backgroundColor;
    targetEl.style.transition = 'background-color 0.25s ease';
    targetEl.style.backgroundColor = 'rgba(245, 158, 11, 0.25)';
    window.setTimeout(() => {
      targetEl.style.backgroundColor = prevBg;
    }, 1100);
  };

  const handleDownloadWord = async () => {
    if (!lkjModel) return;
    setIsDownloadingDocx(true);
    try {
      await downloadDokumenLkjDocx(lkjModel, dynamicTocMap);
    } finally {
      setIsDownloadingDocx(false);
    }
  };

  const previewHtml = useMemo(
    () =>
      lkjModel
        ? buildDokumenLkjHtmlDocument(lkjModel, { previewMode: true })
        : '',
    [lkjModel]
  );

  useEffect(() => {
    const el = previewHostRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => {
      if (previewHostRef.current) {
        setPreviewHostWidth(previewHostRef.current.clientWidth || A4_PORTRAIT_WIDTH_PX);
      }
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isFullscreen]);

  const handlePreviewIframeLoad = () => {
    const iframe = previewIframeRef.current;
    if (!iframe) return;
    const win = iframe.contentWindow as
      | (Window & {
          __lkjTocMap?: Record<string, string>;
          __lkjPageCount?: number;
        })
      | null;
    const doc = iframe.contentDocument;
    if (win?.__lkjTocMap) {
      setDynamicTocMap(win.__lkjTocMap);
    }
    if (typeof win?.__lkjPageCount === 'number') {
      setDynamicPageCount(win.__lkjPageCount);
    }
    if (doc) {
      const measure = () => {
        const sheets = doc.querySelectorAll('.a4-sheet');
        const lastEl = sheets.length > 0 ? (sheets[sheets.length - 1] as HTMLElement) : null;
        const h = lastEl
          ? lastEl.offsetTop + lastEl.offsetHeight
          : Math.max(doc.body?.scrollHeight || 0, 1123);
        setIframeHeight(Math.max(h, 1123));
      };
      measure();
      window.setTimeout(measure, 120);
    }
  };

  const previewScale =
    zoomMode === 'fit' && previewHostWidth > 0
      ? Math.min(1, previewHostWidth / A4_PORTRAIT_WIDTH_PX)
      : 1;
  const isPreviewScaled = previewScale < 0.999;

  if (!activePegawai || !lkjModel) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 text-center text-xs text-zinc-600 dark:text-zinc-400">
        Data pegawai belum tersedia untuk membuat draft Laporan Kinerja (LKj).
      </div>
    );
  }

  const coverTitle =
    lkjModel.periode === 'tahunan'
      ? `LAPORAN KINERJA TAHUN ${lkjModel.year}`
      : `LAPORAN KINERJA ${lkjModel.periodeUpperTitle} TAHUN ${lkjModel.year}`;
  const bab1TitleA = lkjModel.isStruktural
    ? 'A. Tugas Pokok dan Fungsi Jabatan'
    : 'A. Tugas Pokok';

  return (
    <div className="space-y-4">
      {/* Control Toolbar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2">
              <BookOpen
                className="w-4 h-4 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <span className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                Draft Laporan Kinerja (LKj)
              </span>
            </div>

            {/* Periode Selector: TW I - IV */}
            <div
              role="group"
              aria-label="Pilih Periode LKj"
              className="inline-flex items-center h-8 p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
            >
              {(
                [
                  { id: 'tw1', label: 'TW I' },
                  { id: 'tw2', label: 'TW II' },
                  { id: 'tw3', label: 'TW III' },
                  { id: 'tw4', label: 'TW IV' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={periode === p.id}
                  onClick={() => {
                    setPeriodeTouched(true);
                    setPeriode(p.id);
                    onPeriodeChange?.(p.id);
                  }}
                  className={`h-7 px-2.5 text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
                    periode === p.id
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {isPegawaiP3kpw ? (
              <div
                role="group"
                aria-label="Periode P3KPW"
                className="inline-flex items-center h-8 p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
              >
                {(
                  [
                    { id: 'jan_sep', label: 'JAN - SEP' },
                    { id: 'okt_des', label: 'OKT - DES' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={p3kpwPeriode === opt.id}
                    onClick={() => {
                      setP3kpwPeriodeTouched(true);
                      setP3kpwPeriode(opt.id);
                    }}
                    className={`h-7 px-2.5 text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
                      p3kpwPeriode === opt.id
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : (
              onChangeTahapan && (
                <div
                  role="group"
                  aria-label="Tahapan Dokumen"
                  className="inline-flex items-center h-8 p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                >
                  {(['Penetapan', 'Perubahan'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={tahapan === t}
                      onClick={() => onChangeTahapan(t)}
                      className={`h-7 px-2.5 text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
                        tahapan === t
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                          : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center h-9 p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 lg:hidden">
              <button
                type="button"
                aria-pressed={zoomMode === 'fit'}
                onClick={() => setZoomMode('fit')}
                className={`h-8 px-2.5 text-[11px] font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  zoomMode === 'fit'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Pas Layar
              </button>
              <button
                type="button"
                aria-pressed={zoomMode === 'actual'}
                onClick={() => setZoomMode('actual')}
                className={`h-8 px-2.5 text-[11px] font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  zoomMode === 'actual'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                100% A4
              </button>
            </div>

            <button
              type="button"
              disabled={isNarrativeLocked}
              title={isNarrativeLocked ? narrativeLockMessage : 'Edit narasi evaluasi LKj'}
              onClick={() => {
                if (isNarrativeLocked) return;
                setIsEditorOpen((prev) => !prev);
              }}
              className={`h-9 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${
                isEditorOpen && !isNarrativeLocked
                  ? 'bg-amber-800 hover:bg-amber-900 text-white ring-2 ring-amber-400/50'
                  : 'bg-amber-700 hover:bg-amber-800 text-white'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isEditorOpen && !isNarrativeLocked ? 'Tutup Narasi' : 'Edit Narasi'}</span>
            </button>

            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={isDownloadLocked}
                onClick={() => {
                  if (isDownloadLocked) return;
                  printDokumenLkjPdf(lkjModel);
                }}
                title={
                  isDownloadLocked
                    ? downloadLockMessage
                    : 'Unduh atau cetak PDF'
                }
                className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-white dark:bg-zinc-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-zinc-800 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Printer
                  className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0"
                  aria-hidden="true"
                />
                <span>PDF</span>
              </button>

              <button
                type="button"
                disabled={isDownloadingDocx || isDownloadLocked}
                onClick={() => {
                  if (isDownloadLocked) return;
                  void handleDownloadWord();
                }}
                title={
                  isDownloadLocked
                    ? downloadLockMessage
                    : 'Unduh Word (.docx)'
                }
                className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-white dark:bg-zinc-800 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-zinc-800 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                <span>
                  {isDownloadingDocx ? 'Menyiapkan...' : 'Word'}
                </span>
              </button>
            </div>

            <span
              aria-hidden="true"
              className="hidden sm:block h-5 w-px bg-zinc-200 dark:bg-zinc-800"
            />

            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={isNavPaneOpen}
                onClick={() => setIsNavPaneOpen((prev) => !prev)}
                title={isNavPaneOpen ? 'Sembunyikan Navigation Pane' : 'Tampilkan Navigation Pane'}
                className={`h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  isNavPaneOpen
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                    : 'bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 border-zinc-300 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-700'
                }`}
              >
                <PanelLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Navigasi</span>
              </button>

              <button
                type="button"
                onClick={() => setIsFullscreen(true)}
                className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 transition-colors cursor-pointer whitespace-nowrap"
                title="Buka Pratinjau Penuh"
              >
                <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Lihat Penuh</span>
              </button>
            </div>
          </div>
        </div>

        {(isDownloadLocked || isNarrativeLocked) && (
          <div className="text-[11px] font-medium text-amber-800 dark:text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2 flex flex-wrap gap-x-4 gap-y-1">
            {isNarrativeLocked && <span>{narrativeLockMessage}</span>}
            {isDownloadLocked && <span>{downloadLockMessage}</span>}
          </div>
        )}

        {/* Parameter Bar: Selaras satu garis horizontal */}
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2.5">
          {!lockedPegawai && (
            <div className="min-w-[230px] flex-1 max-w-sm">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pegawai Penyusun LKj</span>
              </label>
              <SearchablePegawaiSelect
                pegawaiList={activePegawaiList}
                value={activePegawai.id}
                onChange={setSelectedPegawaiId}
                valueKey="id"
                placeholder="Pilih pegawai penyusun..."
                searchPlaceholder="Cari nama, NIP, atau jabatan..."
                ariaLabel="Pilih Pegawai Penyusun LKj"
              />
            </div>
          )}

          <div className="w-full sm:w-44">
            <label
              htmlFor="lkj-tanggal-input"
              className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1"
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tanggal Laporan</span>
            </label>
            <input
              id="lkj-tanggal-input"
              type="date"
              disabled={isDateLockedByAdmin}
              value={isDateLockedByAdmin && adminDateForPeriode ? adminDateForPeriode : tanggalIso}
              title={
                isDateLockedByAdmin
                  ? 'Tanggal ditetapkan oleh Admin'
                  : 'Pilih tanggal laporan LKj'
              }
              onChange={(e) => {
                if (isDateLockedByAdmin) return;
                setTanggalIso(e.target.value);
              }}
              className="h-9 w-full px-3 text-xs font-mono font-semibold rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 disabled:opacity-65 disabled:cursor-not-allowed"
            />
            {isDateLockedByAdmin && (
              <span className="block text-[10px] text-amber-700 dark:text-amber-400 mt-0.5 font-medium">
                Ditetapkan oleh Admin
              </span>
            )}
          </div>

          <div>
            <span className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Perataan Tanda Tangan
            </span>
            <div
              role="group"
              aria-label="Perataan Tanda Tangan"
              className="inline-flex items-center h-9 p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
            >
              <button
                type="button"
                aria-pressed={ttdAlign === 'center'}
                onClick={() => handleChangeTtdAlign('center')}
                className={`inline-flex items-center gap-1.5 h-7.5 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  ttdAlign === 'center'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                <AlignCenter className="w-3.5 h-3.5" aria-hidden="true" />
                <span>TTD Tengah</span>
              </button>
              <button
                type="button"
                aria-pressed={ttdAlign === 'left'}
                onClick={() => handleChangeTtdAlign('left')}
                className={`inline-flex items-center gap-1.5 h-7.5 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  ttdAlign === 'left'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                <AlignLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>TTD Kiri</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div>
              <span className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Tanda Tangan Elektronik
              </span>
              <label className="inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={includeAnchor}
                  onChange={(e) => setIncludeAnchor(e.target.checked)}
                  className="accent-amber-600 cursor-pointer"
                />
                <Tag
                  className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <span>Anchor TTE</span>
              </label>
            </div>

            {includeAnchor && (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  aria-label="Anchor Pihak Pertama"
                  value={anchorPihakPertama}
                  onChange={(e) => setAnchorPihakPertama(e.target.value)}
                  className="h-9 w-36 px-2.5 text-[11px] font-mono font-semibold rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                />
                <input
                  type="text"
                  aria-label="Anchor Pihak Kedua"
                  value={anchorPihakKedua}
                  onChange={(e) => setAnchorPihakKedua(e.target.value)}
                  className="h-9 w-36 px-2.5 text-[11px] font-mono font-semibold rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                />
              </div>
            )}
          </div>
        </div>

        {(inheritedFromPeriode || saveToast) && (
          <div className="flex flex-wrap items-center gap-2">
            {inheritedFromPeriode && (
              <div className="px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs font-medium text-amber-900 dark:text-amber-200 inline-flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>
                  Narasi {lkjModel.periodeLabel} otomatis disalin dari{' '}
                  <strong>{LKJ_PERIODE_META[inheritedFromPeriode].label}</strong>. Klik{' '}
                  <strong>Edit Narasi LKj</strong> bila ingin mengubah khusus untuk periode ini.
                </span>
              </div>
            )}
            {saveToast && (
              <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{saveToast}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Collapsible Persistent Narrative Editor */}
      {isEditorOpen && (
        <form
          onSubmit={handleSaveNarrative}
          className="bg-white dark:bg-zinc-900 border-2 border-amber-300/80 dark:border-amber-800/60 rounded-2xl p-4 sm:p-5 space-y-4 text-xs shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-zinc-800">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-sm text-zinc-900 dark:text-zinc-100">
                  Editor Narasi LKj ({lkjModel.periodeLabel} {selectedYear})
                </span>
                {inheritedFromPeriode ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200">
                    Disalin dari {LKJ_PERIODE_META[inheritedFromPeriode].label}
                  </span>
                ) : ownNarrative ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200">
                    Tersimpan untuk {lkjModel.periodeLabel}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-stone-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                    Belum ada narasi tersimpan
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                Untuk bagian Pendukung, Penghambat, Upaya, Efisiensi, dan
                Rekomendasi, setiap baris baru menjadi poin bernomor (1, 2, 3...).
                Jika dibiarkan kosong, dokumen akan menampilkan{' '}
                <strong>"1. Tidak ada"</strong>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {ownNarrative && previousAvailablePeriode && (
                <button
                  type="button"
                  onClick={handleCopyFromPreviousPeriode}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    Salin dari {LKJ_PERIODE_META[previousAvailablePeriode].label}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                aria-label="Tutup Editor Narasi"
                className="inline-flex items-center justify-center h-9 w-9 rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="font-bold text-zinc-800 dark:text-zinc-200">
                  {bab1TitleA} (BAB I)
                </label>
                {draftTupoksi.trim() && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-stone-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                    Terdeteksi: {tupoksiStats.paraCount} paragraf,{' '}
                    {tupoksiStats.numCount} poin angka
                  </span>
                )}
              </div>
              <div
                role="group"
                aria-label="Format Cepat Tugas Pokok dan Fungsi"
                className="flex flex-wrap items-center gap-1"
              >
                <button
                  type="button"
                  onClick={handleFormatTupoksiParagraph}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 cursor-pointer"
                  title="Jadikan semua baris sebagai paragraf menjorok"
                >
                  <AlignJustify className="w-3 h-3" aria-hidden="true" />
                  <span>Paragraf</span>
                </button>
                <button
                  type="button"
                  onClick={handleFormatTupoksiNumbered}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 cursor-pointer"
                  title="Format semua baris menjadi poin angka (1. 2. 3.)"
                >
                  <ListOrdered className="w-3 h-3" aria-hidden="true" />
                  <span>Poin Angka (1. 2. 3.)</span>
                </button>
                <button
                  type="button"
                  onClick={handleFormatTupoksiCombined}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 cursor-pointer"
                  title="Baris pertama paragraf pengantar, baris berikutnya poin angka"
                >
                  <Layers className="w-3 h-3" aria-hidden="true" />
                  <span>Kombinasi</span>
                </button>
                <button
                  type="button"
                  onClick={handleAppendTupoksiPoint}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 cursor-pointer"
                  title="Tambah baris poin bernomor berikutnya"
                >
                  <span>+ Poin</span>
                </button>
              </div>
            </div>
            <textarea
              rows={4}
              value={draftTupoksi}
              onChange={(e) => setDraftTupoksi(e.target.value)}
              placeholder='Ketik paragraf biasa, poin angka ("1. ..."), atau kombinasi keduanya. Kosongkan untuk menampilkan "Tidak ada".'
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 leading-relaxed"
            />
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Tips: Awali baris dengan <code>1. </code>, <code>2. </code> untuk
              poin angka, dan tulis tanpa nomor untuk paragraf menjorok.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-zinc-800 dark:text-zinc-200 mb-1">
                Faktor Pendukung (1 poin per baris)
              </label>
              <textarea
                rows={3}
                value={draftPendukung}
                onChange={(e) => setDraftPendukung(e.target.value)}
                placeholder='Kosongkan jika belum ada (dokumen akan menampilkan: "Tidak ada")'
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>
            <div>
              <label className="block font-bold text-zinc-800 dark:text-zinc-200 mb-1">
                Faktor Penghambat (1 poin per baris)
              </label>
              <textarea
                rows={3}
                value={draftPenghambat}
                onChange={(e) => setDraftPenghambat(e.target.value)}
                placeholder='Kosongkan jika belum ada (dokumen akan menampilkan: "Tidak ada")'
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-zinc-800 dark:text-zinc-200 mb-1">
                Upaya Periode Selanjutnya (1 poin per baris)
              </label>
              <textarea
                rows={3}
                value={draftUpaya}
                onChange={(e) => setDraftUpaya(e.target.value)}
                placeholder='Kosongkan jika belum ada (dokumen akan menampilkan: "Tidak ada")'
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>
            <div>
              <label className="block font-bold text-zinc-800 dark:text-zinc-200 mb-1">
                Rekomendasi BAB III (1 poin per baris)
              </label>
              <textarea
                rows={3}
                value={draftRekomendasi}
                onChange={(e) => setDraftRekomendasi(e.target.value)}
                placeholder='Kosongkan jika belum ada (dokumen akan menampilkan: "Tidak ada")'
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>
          </div>

          {lkjModel.isStruktural && (
            <div>
              <label className="block font-bold text-zinc-800 dark:text-zinc-200 mb-1">
                Penjelasan Efisiensi Anggaran (Khusus Struktural · 1 poin per
                baris)
              </label>
              <textarea
                rows={2}
                value={draftEfisiensi}
                onChange={(e) => setDraftEfisiensi(e.target.value)}
                placeholder='Kosongkan jika belum ada (dokumen akan menampilkan: "Tidak ada")'
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950"
              />
            </div>
          )}

          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditorOpen(false)}
              className="inline-flex items-center justify-center h-9 px-4 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Simpan Narasi {lkjModel.periodeLabel}</span>
            </button>
          </div>
        </form>
      )}

      {/* Live A4 Portrait Document Preview Canvas (normal or fullscreen overlay) */}
      <div
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 flex flex-col bg-stone-200 dark:bg-zinc-950'
            : 'bg-stone-200/75 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-2.5 sm:p-6 space-y-6 max-h-[calc(100dvh-220px)] overflow-y-auto overflow-x-auto'
        }
      >
        {isFullscreen && (
          <div className="shrink-0 bg-white/95 dark:bg-zinc-900/95 border-b border-zinc-200 dark:border-zinc-800 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 min-w-0">
              <BookOpen
                className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <span className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                {coverTitle} · {lkjModel.pihakPertama.nama}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isDownloadLocked}
                onClick={() => {
                  if (isDownloadLocked) return;
                  printDokumenLkjPdf(lkjModel);
                }}
                title={isDownloadLocked ? downloadLockMessage : 'Unduh atau cetak PDF'}
                className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-white dark:bg-zinc-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Printer className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                disabled={isDownloadingDocx || isDownloadLocked}
                title={isDownloadLocked ? downloadLockMessage : 'Unduh Word (.docx)'}
                onClick={() => {
                  if (isDownloadLocked) return;
                  void handleDownloadWord();
                }}
                className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-white dark:bg-zinc-800 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                <FileDown className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>{isDownloadingDocx ? 'Menyiapkan...' : 'Word'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
              >
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tutup (Esc)</span>
              </button>
            </div>
          </div>
        )}
        <div
          className={
            isFullscreen
              ? 'flex-1 min-h-0 flex overflow-hidden'
              : 'flex flex-col lg:flex-row items-start gap-4'
          }
        >
          {isNavPaneOpen && (
            <aside
              aria-label="Navigation Pane Dokumen LKj"
              className={
                isFullscreen
                  ? 'hidden md:flex flex-col w-64 shrink-0 bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 overflow-y-auto p-3'
                  : 'w-full lg:w-60 shrink-0 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 lg:sticky lg:top-0 max-h-[300px] lg:max-h-[calc(100dvh-270px)] overflow-y-auto shadow-xs'
              }
            >
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-200 dark:border-zinc-800">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  Navigation Pane
                </span>
                <button
                  type="button"
                  onClick={() => setIsNavPaneOpen(false)}
                  aria-label="Tutup Navigation Pane"
                  className="p-0.5 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <nav className="space-y-0.5">
                {navOutlineItems.map((item) => {
                  const isActive = activeNavTarget === item.tocTarget;
                  return (
                    <button
                      key={item.tocTarget || item.title}
                      type="button"
                      onClick={() => handleJumpToSection(item.tocTarget)}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-left text-[11px] transition-colors cursor-pointer ${
                        item.isMain ? 'font-bold' : 'pl-5 font-medium'
                      } ${
                        isActive
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span className="truncate">{item.title}</span>
                      <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 shrink-0 tabular-nums">
                        {item.page}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </aside>
          )}
          <div
            className={
              isFullscreen
                ? 'flex-1 overflow-y-auto overflow-x-auto p-3 sm:p-6 space-y-4'
                : 'flex-1 min-w-0 w-full space-y-4'
            }
          >
            <div className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 text-center">
              Pratinjau Kertas A4 Portrait (210 &times; 297 mm · Margin 3 cm / 2.3 cm · Cambria 12pt{dynamicPageCount > 0 ? ` · ${dynamicPageCount} halaman` : ''})
            </div>
            <div
              ref={previewHostRef}
              className={`w-full ${
                zoomMode === 'actual' ? 'overflow-x-auto pb-2' : 'overflow-hidden'
              }`}
            >
              <div
                style={{
                  width: isPreviewScaled
                    ? `${Math.floor(A4_PORTRAIT_WIDTH_PX * previewScale)}px`
                    : `${A4_PORTRAIT_WIDTH_PX}px`,
                  height: `${Math.ceil(iframeHeight * previewScale)}px`,
                  margin: '0 auto',
                }}
              >
                <iframe
                  ref={previewIframeRef}
                  title={`Pratinjau Dokumen LKj ${lkjModel.periodeLabel} ${lkjModel.year}`}
                  srcDoc={previewHtml}
                  onLoad={handlePreviewIframeLoad}
                  scrolling="no"
                  style={{
                    width: `${A4_PORTRAIT_WIDTH_PX}px`,
                    height: `${iframeHeight}px`,
                    border: 'none',
                    background: 'transparent',
                    transform: isPreviewScaled ? `scale(${previewScale})` : undefined,
                    transformOrigin: 'top left',
                    display: 'block',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
