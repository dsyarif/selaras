/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Printer,
  FileDown,
  Tag,
  Calendar,
  UserCheck,
  Maximize2,
  Minimize2,
  AlignCenter,
  AlignLeft,
} from 'lucide-react';
import {
  MasterBidang,
  MasterPegawai,
  MasterWaliKota,
} from '../types/master';
import {
  AngkasDatabaseState,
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
  buildDokumenPkModel,
  formatRupiahPk,
} from '../utils/dokumenPkData';
import {
  downloadDokumenPkDocx,
  printDokumenPkPdf,
} from '../utils/dokumenPkDocx';
import { A4SheetViewport } from './A4SheetViewport';
import { SearchablePegawaiSelect } from './SearchablePegawaiSelect';

interface DokumenPkPreviewViewProps {
  selectedYear: number;
  tahapan: RenjaTahapanType;
  onChangeTahapan?: (tahapan: RenjaTahapanType) => void;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  angkasState?: AngkasDatabaseState;
  realisasiState: RealisasiDatabaseState;
  uraianTugasState: UraianTugasDatabaseState;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  waliKota?: MasterWaliKota;
  defaultTanggalIso?: string;
  /** Bila diisi, dokumen dikunci pada pegawai ini (mode Portal Pegawai). Bila kosong, admin bebas memilih pegawai. */
  lockedPegawai?: MasterPegawai;
  /** Bila true, tombol unduh PDF & Word dikunci (mis. menunggu verifikasi Admin). */
  isDownloadLocked?: boolean;
  downloadLockMessage?: string;
}

function getDefaultTanggalIso(year: number): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export const DokumenPkPreviewView: React.FC<DokumenPkPreviewViewProps> = ({
  selectedYear,
  tahapan,
  onChangeTahapan,
  tujuans,
  programs,
  renjaState,
  renaksiState,
  angkasState,
  realisasiState,
  uraianTugasState,
  bidangList,
  pegawaiList,
  waliKota,
  defaultTanggalIso,
  lockedPegawai,
  isDownloadLocked = false,
  downloadLockMessage = 'Dokumen hanya dapat diunduh setelah berstatus Terverifikasi oleh Admin.',
}) => {
  const activePegawaiList = useMemo(
    () =>
      [...pegawaiList]
        .filter((p) => p.status !== 'Pensiun' && p.status !== 'Tidak Aktif')
        .sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
    [pegawaiList]
  );

  const [selectedPegawaiId, setSelectedPegawaiId] = useState<string>(
    lockedPegawai?.id || activePegawaiList[0]?.id || ''
  );
  const isDateLockedByAdmin = Boolean(lockedPegawai && defaultTanggalIso);
  const [tanggalIso, setTanggalIso] = useState<string>(
    () => defaultTanggalIso || getDefaultTanggalIso(selectedYear)
  );
  const [tanggalTouched, setTanggalTouched] = useState<boolean>(false);
  const [includeAnchor, setIncludeAnchor] = useState<boolean>(true);
  const [anchorPihakPertama, setAnchorPihakPertama] =
    useState<string>('${ttd_pengirim1}');
  const [anchorPihakKedua, setAnchorPihakKedua] =
    useState<string>('${ttd_pengirim2}');
  const [isDownloadingDocx, setIsDownloadingDocx] = useState<boolean>(false);
  const [zoomMode, setZoomMode] = useState<'fit' | 'actual'>('fit');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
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
    if (isDateLockedByAdmin && defaultTanggalIso) {
      setTanggalIso(defaultTanggalIso);
      return;
    }
    if (tanggalTouched) return;
    if (defaultTanggalIso) {
      setTanggalIso(defaultTanggalIso);
      return;
    }
    setTanggalIso((prev) => {
      const parts = prev.split('-');
      if (parts.length === 3) {
        return `${selectedYear}-${parts[1]}-${parts[2]}`;
      }
      return getDefaultTanggalIso(selectedYear);
    });
  }, [selectedYear, defaultTanggalIso, tanggalTouched, isDateLockedByAdmin]);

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

  const pkModel = useMemo(() => {
    if (!activePegawai) return null;
    return buildDokumenPkModel({
      pegawai: activePegawai,
      pegawaiList,
      bidangList,
      waliKota: resolvedWaliKota,
      programs,
      renjaState,
      computedRealisasi,
      uraianTugasState,
      selectedYear,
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
    computedRealisasi,
    uraianTugasState,
    selectedYear,
    effectiveTahapan,
    p3kpwPeriode,
    tanggalIso,
    ttdAlign,
    includeAnchor,
    anchorPihakPertama,
    anchorPihakKedua,
  ]);

  const handleDownloadWord = async () => {
    if (!pkModel) return;
    setIsDownloadingDocx(true);
    try {
      await downloadDokumenPkDocx(pkModel);
    } finally {
      setIsDownloadingDocx(false);
    }
  };

  if (!activePegawai || !pkModel) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 text-center text-xs text-zinc-600 dark:text-zinc-400">
        Data pegawai belum tersedia untuk membuat draft Dokumen Perjanjian
        Kinerja.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Control Toolbar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2">
              <FileText
                className="w-4 h-4 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <span className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                Draft Perjanjian Kinerja ({effectiveTahapan} {selectedYear})
              </span>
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
            <div className="inline-flex items-center h-9 p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 xl:hidden">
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

            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={isDownloadLocked}
                title={
                  isDownloadLocked
                    ? downloadLockMessage
                    : 'Unduh atau cetak PDF'
                }
                onClick={() => {
                  if (isDownloadLocked) return;
                  printDokumenPkPdf(pkModel);
                }}
                className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-white dark:bg-zinc-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-zinc-800 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                disabled={isDownloadingDocx || isDownloadLocked}
                title={
                  isDownloadLocked
                    ? downloadLockMessage
                    : 'Unduh Word (.docx)'
                }
                onClick={() => {
                  if (isDownloadLocked) return;
                  void handleDownloadWord();
                }}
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

        {isDownloadLocked && (
          <div className="text-[11px] font-medium text-amber-800 dark:text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2">
            {downloadLockMessage}
          </div>
        )}

        {/* Parameter Bar: Selaras satu garis horizontal */}
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2.5">
          {!lockedPegawai && (
            <div className="min-w-[230px] flex-1 max-w-sm">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pegawai (Pihak Pertama)</span>
              </label>
              <SearchablePegawaiSelect
                pegawaiList={activePegawaiList}
                value={activePegawai.id}
                onChange={setSelectedPegawaiId}
                valueKey="id"
                ariaLabel="Pilih Pegawai Pihak Pertama"
                searchPlaceholder="Cari nama, NIP, jabatan..."
              />
            </div>
          )}

          <div className="w-full sm:w-44">
            <label
              htmlFor="pk-tanggal-input"
              className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1"
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tanggal Penandatanganan</span>
            </label>
            <input
              id="pk-tanggal-input"
              type="date"
              disabled={isDateLockedByAdmin}
              value={isDateLockedByAdmin && defaultTanggalIso ? defaultTanggalIso : tanggalIso}
              title={
                isDateLockedByAdmin
                  ? 'Tanggal ditetapkan oleh Admin'
                  : 'Pilih tanggal penandatanganan dokumen PK'
              }
              onChange={(e) => {
                if (isDateLockedByAdmin) return;
                setTanggalTouched(true);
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
                <Tag className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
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
      </div>

      {/* Live Scrollable A4 Paper Preview Canvas (normal or fullscreen overlay) */}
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
              <FileText
                className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <span className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                {pkModel.title} · {pkModel.pihakPertama.nama}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isDownloadLocked}
                title={isDownloadLocked ? downloadLockMessage : 'Unduh atau cetak PDF'}
                onClick={() => {
                  if (isDownloadLocked) return;
                  printDokumenPkPdf(pkModel);
                }}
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
              ? 'flex-1 overflow-y-auto overflow-x-auto p-3 sm:p-6 space-y-6'
              : 'space-y-6'
          }
        >
        {/* HALAMAN 1: PORTRAIT A4 (210 x 297 mm) */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 text-center">
            Halaman 1 · Lembar Pernyataan PK (A4 Portrait 210 &times; 297 mm · Arial)
          </div>
          <A4SheetViewport
            orientation="portrait"
            zoomMode={zoomMode}
            style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
            className="px-[75px] py-[68px] text-[11pt] leading-relaxed"
          >
            <div className="flex justify-center mb-4">
              <img
                src="/logo-kota-pekalongan.png"
                alt="Lambang Kota Pekalongan"
                className="h-18 w-auto object-contain"
              />
            </div>

            <h2 className="text-center font-bold text-sm tracking-wide mb-6">
              {pkModel.title}
            </h2>

            <p className="text-justify mb-4">
              Dalam rangka mewujudkan manajemen pemerintahan yang efektif,
              transparan dan akuntabel serta berorientasi pada hasil, yang
              bertanda tangan di bawah ini:
            </p>

            <table className="w-full mb-2 ml-6 sm:ml-10">
              <tbody>
                <tr>
                  <td className="w-24 py-0.5 align-top">Nama</td>
                  <td className="w-4 py-0.5 align-top">:</td>
                  <td className="py-0.5 font-bold uppercase">
                    {pkModel.pihakPertama.nama}
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 align-top">Jabatan</td>
                  <td className="py-0.5 align-top">:</td>
                  <td className="py-0.5 font-bold uppercase">
                    {pkModel.pihakPertama.jabatan}
                  </td>
                </tr>
              </tbody>
            </table>

            <p className="mb-3">selanjutnya disebut pihak pertama</p>

            <table className="w-full mb-2 ml-6 sm:ml-10">
              <tbody>
                <tr>
                  <td className="w-24 py-0.5 align-top">Nama</td>
                  <td className="w-4 py-0.5 align-top">:</td>
                  <td className="py-0.5 font-bold uppercase">
                    {pkModel.pihakKedua.nama}
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 align-top">Jabatan</td>
                  <td className="py-0.5 align-top">:</td>
                  <td className="py-0.5 font-bold uppercase">
                    {pkModel.pihakKedua.jabatan}
                  </td>
                </tr>
              </tbody>
            </table>

            <p className="mb-5">
              selaku atasan pihak pertama, selanjutnya disebut pihak kedua
            </p>

            <p className="text-justify mb-4">
              Pihak Pertama berjanji akan mewujudkan target kinerja yang
              seharusnya sesuai dengan lampiran perjanjian ini, dalam rangka
              mencapai target kinerja jangka menengah seperti yang telah
              ditetapkan dalam dokumen perencanaan. Keberhasilan dan kegagalan
              pencapaian kinerja tersebut menjadi tanggung jawab kami.
            </p>

            <p className="text-justify mb-10">
              Pihak Kedua akan melakukan supervisi yang diperlukan serta akan
              melakukan evaluasi terhadap capaian kinerja dari perjanjian ini
              dan mengambil tindakan yang diperlukan dalam rangka pemberian
              penghargaan dan sanksi.
            </p>

            <table
              className={`w-full border-collapse ${
                pkModel.ttdAlign === 'left' ? 'text-left' : 'text-center'
              } text-[12.5px]`}
            >
              <tbody>
                <tr className="align-top">
                  <td className="w-1/2 px-3 align-top">
                    <div className="h-5" />
                    <div className="font-bold">Pihak Kedua,</div>
                    <div className="font-bold leading-snug">
                      {pkModel.pihakKedua.jabatan}
                    </div>
                  </td>
                  <td className="w-1/2 px-3 align-top">
                    <div className="font-bold">
                      {pkModel.kota}, {pkModel.tanggalFormatted}
                    </div>
                    <div className="font-bold">Pihak Pertama,</div>
                    <div className="font-bold leading-snug">
                      {pkModel.pihakPertama.jabatan}
                    </div>
                  </td>
                </tr>
                <tr>
                  <td className="w-1/2 h-28 px-3 align-middle">
                    {pkModel.includeAnchor && (
                      <span className="inline-block font-mono text-xs px-2 py-0.5 rounded bg-amber-50 border border-dashed border-amber-400 text-zinc-900">
                        {pkModel.anchorPihakKedua}
                      </span>
                    )}
                  </td>
                  <td className="w-1/2 h-28 px-3 align-middle">
                    {pkModel.includeAnchor && (
                      <span className="inline-block font-mono text-xs px-2 py-0.5 rounded bg-amber-50 border border-dashed border-amber-400 text-zinc-900">
                        {pkModel.anchorPihakPertama}
                      </span>
                    )}
                  </td>
                </tr>
                <tr className="align-top">
                  <td className="w-1/2 px-3 align-top">
                    <div className="font-bold underline uppercase">
                      {pkModel.pihakKedua.nama}
                    </div>
                    {!pkModel.pihakKedua.isWaliKota &&
                      pkModel.pihakKedua.nip && (
                        <div className="font-bold">
                          NIP. {pkModel.pihakKedua.nip}
                        </div>
                      )}
                  </td>
                  <td className="w-1/2 px-3 align-top">
                    <div className="font-bold underline uppercase">
                      {pkModel.pihakPertama.nama}
                    </div>
                    {pkModel.pihakPertama.nip && (
                      <div className="font-bold">
                        NIP. {pkModel.pihakPertama.nip}
                      </div>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </A4SheetViewport>
        </div>

        {/* HALAMAN 2+: LANDSCAPE A4 (297 x 210 mm) */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 text-center">
            Halaman 2 · Lampiran Target Kinerja{' '}
            {pkModel.isStruktural ? '& Pagu Anggaran ' : ''}(A4 Landscape 297 &times; 210 mm · Arial)
          </div>
          <A4SheetViewport
            orientation="landscape"
            zoomMode={zoomMode}
            style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
            className="px-[60px] py-[53px] text-[10pt] leading-snug"
          >
            <h2 className="text-center font-bold text-sm tracking-wide mb-4">
              {pkModel.title}
            </h2>

            <div className="font-bold text-[12.5px] mb-2.5">
              Unit Kerja: {pkModel.unitKerja}
            </div>

            <table className="w-full border-collapse border border-black text-[11.5px]">
              <thead>
                <tr className="bg-zinc-200 text-center font-bold">
                  <th className="border border-black py-2 px-2 w-[5%]">NO.</th>
                  <th className="border border-black py-2 px-2.5 w-[24%]">
                    {pkModel.sasaranColumnHeader}
                  </th>
                  <th className="border border-black py-2 px-2.5 w-[26%]">
                    INDIKATOR KINERJA
                  </th>
                  <th className="border border-black py-2 px-2 w-[12%]">
                    TARGET
                  </th>
                  <th className="border border-black py-2 px-2.5 w-[33%]">
                    KETERANGAN
                  </th>
                </tr>
                <tr className="bg-zinc-200 text-center font-bold text-[11px]">
                  <th className="border border-black py-1">(1)</th>
                  <th className="border border-black py-1">(2)</th>
                  <th className="border border-black py-1">(3)</th>
                  <th className="border border-black py-1">(4)</th>
                  <th className="border border-black py-1">(5)</th>
                </tr>
              </thead>
              <tbody>
                {pkModel.sections.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="border border-black py-8 px-4 text-center text-zinc-600"
                    >
                      Belum ada indikator kinerja / uraian tugas untuk pegawai
                      ini pada Tahun {selectedYear} ({tahapan}).
                    </td>
                  </tr>
                ) : (
                  pkModel.sections.map((sec, sIdx) => (
                    <React.Fragment key={sIdx}>
                      {sec.sectionTitle && (
                        <tr className="bg-zinc-100 font-bold">
                          <td
                            colSpan={5}
                            className="border border-black py-1.5 px-2.5"
                          >
                            {sec.sectionTitle}
                          </td>
                        </tr>
                      )}
                      {sec.groups.map((grp) =>
                        grp.items.map((item, itemIdx) => (
                          <tr
                            key={`${sIdx}-${grp.no}-${itemIdx}`}
                            className="align-top"
                          >
                            {itemIdx === 0 && (
                              <>
                                <td
                                  rowSpan={grp.items.length}
                                  className="border border-black py-2 px-2 text-center"
                                >
                                  {grp.no}
                                </td>
                                <td
                                  rowSpan={grp.items.length}
                                  className="border border-black py-2 px-2.5"
                                >
                                  {grp.sasaranLabel}
                                </td>
                              </>
                            )}
                            <td className="border border-black py-2 px-2.5">
                              {item.indikator}
                            </td>
                            <td className="border border-black py-2 px-2 text-center font-medium">
                              {item.targetDisplay}
                            </td>
                            <td className="border border-black py-2 px-2.5 space-y-1">
                              {!item.hideKeterangan && (
                                <>
                                  <div className="whitespace-pre-line">
                                    <span className="font-bold">Formulasi: </span>
                                    {item.formulasi}
                                  </div>
                                  <div>
                                    <span className="font-bold">
                                      Tipe capaian:{' '}
                                    </span>
                                    {item.tipeCapaian}
                                  </div>
                                  <div>
                                    <span className="font-bold">
                                      Sumber data:{' '}
                                    </span>
                                    {item.sumberData}
                                  </div>
                                </>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </React.Fragment>
                  ))
                )}
              </tbody>
            </table>

            {/* Tabel Anggaran Khusus Pejabat Struktural */}
            {pkModel.isStruktural && pkModel.budgetItems.length > 0 && (
              <div className="mt-6">
                <table className="w-full border-collapse text-[12px]">
                  <thead>
                    <tr className="font-bold">
                      <th className="py-1 pr-3 text-left w-[62%]">
                        {pkModel.budgetColumnHeader}
                      </th>
                      <th className="py-1 px-3 text-right w-[24%]">Anggaran</th>
                      <th className="py-1 pl-3 text-center w-[14%]">
                        Keterangan
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pkModel.budgetItems.map((b) => (
                      <tr key={b.no} className="align-top">
                        <td className="py-0.5 pr-3">
                          {b.no}. {b.nama}
                        </td>
                        <td className="py-0.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatRupiahPk(b.anggaran)}
                        </td>
                        <td className="py-0.5 pl-3 text-center">
                          {b.keterangan}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <table
              className={`mt-9 w-full border-collapse ${
                pkModel.ttdAlign === 'left' ? 'text-left' : 'text-center'
              } text-[12.5px]`}
            >
              <tbody>
                <tr className="align-top">
                  <td className="w-1/2 px-3 align-top">
                    <div className="h-5" />
                    {pkModel.tingkatJabatanPk === 'kepala_opd' && (
                      <div className="font-bold">Pihak Kedua,</div>
                    )}
                    <div className="font-bold">
                      {pkModel.pihakKedua.jabatan}
                    </div>
                  </td>
                  <td className="w-1/2 px-3 align-top">
                    <div className="font-bold">
                      {pkModel.kota}, {pkModel.tanggalFormatted}
                    </div>
                    {pkModel.tingkatJabatanPk === 'kepala_opd' && (
                      <div className="font-bold">Pihak Pertama,</div>
                    )}
                    <div className="font-bold">
                      {pkModel.pihakPertama.jabatan}
                    </div>
                  </td>
                </tr>
                <tr>
                  <td className="w-1/2 h-28 px-3 align-middle">
                    {pkModel.includeAnchor && (
                      <span className="inline-block font-mono text-xs px-2 py-0.5 rounded bg-amber-50 border border-dashed border-amber-400 text-zinc-900">
                        {pkModel.anchorPihakKedua}
                      </span>
                    )}
                  </td>
                  <td className="w-1/2 h-28 px-3 align-middle">
                    {pkModel.includeAnchor && (
                      <span className="inline-block font-mono text-xs px-2 py-0.5 rounded bg-amber-50 border border-dashed border-amber-400 text-zinc-900">
                        {pkModel.anchorPihakPertama}
                      </span>
                    )}
                  </td>
                </tr>
                <tr className="align-top">
                  <td className="w-1/2 px-3 align-top">
                    <div className="font-bold underline uppercase">
                      {pkModel.pihakKedua.nama}
                    </div>
                    {!pkModel.pihakKedua.isWaliKota &&
                      pkModel.pihakKedua.nip && (
                        <div className="font-bold">
                          NIP. {pkModel.pihakKedua.nip}
                        </div>
                      )}
                  </td>
                  <td className="w-1/2 px-3 align-top">
                    <div className="font-bold underline uppercase">
                      {pkModel.pihakPertama.nama}
                    </div>
                    {pkModel.pihakPertama.nip && (
                      <div className="font-bold">
                        NIP. {pkModel.pihakPertama.nip}
                      </div>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </A4SheetViewport>
        </div>
        </div>
      </div>
    </div>
  );
};
