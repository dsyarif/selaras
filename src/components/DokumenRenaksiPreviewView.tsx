/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardCheck,
  Printer,
  Maximize2,
  Minimize2,
  AlignCenter,
  AlignLeft,
  Calendar,
  Tag,
  ImagePlus,
  RotateCcw,
  FileDown,
} from 'lucide-react';
import {
  MasterBidang,
  MasterPegawai,
  MasterWaliKota,
} from '../types/master';
import {
  RealisasiDatabaseState,
  RenaksiDatabaseState,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
  SignatureAlignType,
} from '../types/renstra';
import {
  buildDokumenRenaksiModel,
  RenaksiCascadingRow,
} from '../utils/dokumenRenaksiData';
import { printDokumenRenaksiPdf } from '../utils/dokumenRenaksiPrint';
import { downloadDokumenRenaksiDocx } from '../utils/dokumenRenaksiDocx';
import {
  hasCustomKopImage,
  KOP_IMAGE_UPDATED_EVENT,
  loadKopImageUrl,
  loadTtdAlignPreference,
  readAndOptimizeKopImageFile,
  saveCustomKopImage,
  saveTtdAlignPreference,
} from '../utils/uiPreferences';
import { A4SheetViewport } from './A4SheetViewport';

interface DokumenRenaksiPreviewViewProps {
  selectedYear: number;
  tahapan: RenjaTahapanType;
  onChangeTahapan?: (tahapan: RenjaTahapanType) => void;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  realisasiState: RealisasiDatabaseState;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  waliKota?: MasterWaliKota;
}

function getDefaultTanggalIso(year: number): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function getCascadingShadeStyle(
  level: RenaksiCascadingRow['level']
): React.CSSProperties {
  if (level === 'program') return { backgroundColor: '#FFF2CC' };
  if (level === 'kegiatan') return { backgroundColor: '#D9EAD3' };
  return { backgroundColor: '#FFFFFF' };
}

export const DokumenRenaksiPreviewView: React.FC<
  DokumenRenaksiPreviewViewProps
> = ({
  selectedYear,
  tahapan,
  onChangeTahapan,
  tujuans,
  programs,
  renjaState,
  renaksiState,
  realisasiState,
  bidangList,
  pegawaiList,
  waliKota,
}) => {
  const [tanggalIso, setTanggalIso] = useState<string>(() =>
    getDefaultTanggalIso(selectedYear)
  );
  const [ttdAlign, setTtdAlign] = useState<SignatureAlignType>(() =>
    loadTtdAlignPreference()
  );
  const [kopImageUrl, setKopImageUrl] = useState<string>(() =>
    loadKopImageUrl()
  );
  const [isCustomKop, setIsCustomKop] = useState<boolean>(() =>
    hasCustomKopImage()
  );
  const [kopError, setKopError] = useState<string>('');
  const kopFileInputRef = useRef<HTMLInputElement | null>(null);
  const [includeAnchor, setIncludeAnchor] = useState<boolean>(true);
  const [anchorTte, setAnchorTte] = useState<string>('');
  const [zoomMode, setZoomMode] = useState<'fit' | 'actual'>('fit');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isDownloadingDocx, setIsDownloadingDocx] = useState<boolean>(false);

  const handleChangeTtdAlign = (next: SignatureAlignType) => {
    setTtdAlign(next);
    saveTtdAlignPreference(next);
  };

  useEffect(() => {
    const syncKop = () => {
      setKopImageUrl(loadKopImageUrl());
      setIsCustomKop(hasCustomKopImage());
    };
    window.addEventListener(KOP_IMAGE_UPDATED_EVENT, syncKop);
    return () => {
      window.removeEventListener(KOP_IMAGE_UPDATED_EVENT, syncKop);
    };
  }, []);

  const handleKopFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setKopError('');
    try {
      const optimizedDataUrl = await readAndOptimizeKopImageFile(file);
      const saved = saveCustomKopImage(optimizedDataUrl);
      if (!saved) {
        setKopError('Ukuran gambar terlalu besar untuk penyimpanan lokal.');
      }
    } catch {
      setKopError('Gagal memuat gambar Kop Surat.');
    }
  };

  useEffect(() => {
    setTanggalIso((prev) => {
      const parts = prev.split('-');
      if (parts.length === 3) {
        return `${selectedYear}-${parts[1]}-${parts[2]}`;
      }
      return getDefaultTanggalIso(selectedYear);
    });
  }, [selectedYear]);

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

  const renaksiModel = useMemo(
    () =>
      buildDokumenRenaksiModel({
        tujuans,
        programs,
        renjaState,
        renaksiState,
        realisasiState,
        bidangList,
        pegawaiList,
        waliKota,
        selectedYear,
        tahapan,
        tanggalIso,
        kopImageUrl,
        ttdAlign,
        includeAnchor,
        anchorTte: anchorTte.trim() || undefined,
      }),
    [
      tujuans,
      programs,
      renjaState,
      renaksiState,
      realisasiState,
      bidangList,
      pegawaiList,
      waliKota,
      selectedYear,
      tahapan,
      tanggalIso,
      kopImageUrl,
      ttdAlign,
      includeAnchor,
      anchorTte,
    ]
  );

  return (
    <div className="space-y-4">
      {/* Control Toolbar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2">
              <ClipboardCheck
                className="w-4 h-4 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <span className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                Draft Dokumen Renaksi ({tahapan} {selectedYear})
              </span>
            </div>

            {onChangeTahapan && (
              <div
                role="group"
                aria-label="Tahapan Dokumen Renaksi"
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
            )}
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto xl:flex-1">
            <div className="col-span-2 sm:col-span-1 inline-flex items-center justify-center h-9 p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 xl:hidden">
              <button
                type="button"
                aria-pressed={zoomMode === 'fit'}
                onClick={() => setZoomMode('fit')}
                className={`flex-1 sm:flex-initial h-7.5 px-2.5 text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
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
                className={`flex-1 sm:flex-initial h-7.5 px-2.5 text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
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
              onClick={() => printDokumenRenaksiPdf(renaksiModel)}
              className="col-span-2 sm:col-span-1 h-9 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Cetak / PDF</span>
            </button>

            <button
              type="button"
              disabled={isDownloadingDocx}
              onClick={async () => {
                setIsDownloadingDocx(true);
                try {
                  await downloadDokumenRenaksiDocx(renaksiModel);
                } finally {
                  setIsDownloadingDocx(false);
                }
              }}
              title="Unduh Dokumen Renaksi dalam format Microsoft Word (.docx)"
              className="col-span-2 sm:col-span-1 h-9 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/35 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {isDownloadingDocx ? 'Menyiapkan...' : 'Word (.docx)'}
              </span>
            </button>

            <input
              ref={kopFileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleKopFileChange}
              className="hidden"
              aria-label="Unggah gambar Kop Surat"
            />
            <button
              type="button"
              onClick={() => kopFileInputRef.current?.click()}
              className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 transition-colors cursor-pointer"
              title="Ganti gambar Kop Surat (berlaku untuk RKO & Renaksi)"
            >
              <ImagePlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Ganti Kop</span>
            </button>
            {isCustomKop && (
              <button
                type="button"
                onClick={() => {
                  setKopError('');
                  saveCustomKopImage(null);
                }}
                className="h-9 inline-flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 transition-colors cursor-pointer"
                title="Kembalikan ke gambar Kop bawaan"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Reset Kop</span>
              </button>
            )}

            <span
              aria-hidden="true"
              className="hidden sm:block sm:ml-auto h-5 w-px bg-zinc-200 dark:bg-zinc-800"
            />

            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              className="col-span-2 sm:col-span-1 h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 transition-colors cursor-pointer"
              title="Buka Pratinjau Penuh"
            >
              <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Lihat Penuh</span>
            </button>
          </div>
        </div>

        {kopError && (
          <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {kopError}
          </div>
        )}

        {/* Parameter Bar */}
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2.5">
          <div className="w-full sm:w-44">
            <label
              htmlFor="renaksi-tanggal-input"
              className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1"
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tanggal Penandatanganan</span>
            </label>
            <input
              id="renaksi-tanggal-input"
              type="date"
              value={tanggalIso}
              onChange={(e) => setTanggalIso(e.target.value)}
              className="h-9 w-full px-3 text-xs font-mono font-semibold rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
            />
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
              <input
                type="text"
                aria-label="Anchor TTE Kepala OPD"
                value={anchorTte}
                placeholder={renaksiModel.anchorTte}
                onChange={(e) => setAnchorTte(e.target.value)}
                title="Kosongkan untuk penomoran otomatis setelah pejabat struktural"
                className="h-9 w-44 px-2.5 text-[11px] font-mono font-semibold rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
              />
            )}
          </div>
        </div>
      </div>

      {/* Live Scrollable A4 Landscape Preview */}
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
              <ClipboardCheck
                className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <span className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                {renaksiModel.title} · {renaksiModel.unitKerjaSubtitle}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => printDokumenRenaksiPdf(renaksiModel)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cetak / PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-bold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tutup (Esc)</span>
              </button>
            </div>
          </div>
        )}

        <div
          className={
            isFullscreen ? 'flex-1 overflow-y-auto p-3 sm:p-6 space-y-6' : 'space-y-6'
          }
        >
          {/* Lembar 1: Kop Surat + Tujuan + Sasaran Strategis */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 text-center">
              Halaman 1 · Kop Surat, Tujuan &amp; Sasaran Strategis (A4 Landscape 297 &times; 210 mm)
            </div>
            <A4SheetViewport
              orientation="landscape"
              zoomMode={isFullscreen ? 'fit' : zoomMode}
              style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
              className="p-8 sm:p-10 text-[10.5px] leading-[1.32]"
            >
              <div>
                {/* Kop Surat Resmi (Gambar) */}
                <div className="mb-3">
                  <img
                    src={renaksiModel.kopImageUrl}
                    alt="Kop Surat"
                    className="w-full max-h-[92px] object-contain mx-auto block"
                  />
                </div>

                {/* Judul Dokumen */}
                <div className="text-center font-bold my-3.5">
                  <div className="text-[13px]">{renaksiModel.title}</div>
                  <div className="text-[12.5px] mt-0.5">
                    {renaksiModel.unitKerjaSubtitle}
                  </div>
                </div>

                {/* Tabel 1: Tujuan */}
                <table className="w-full border-collapse table-fixed border border-black text-[10px] mb-4">
                  <colgroup>
                    <col className="w-[4%]" />
                    <col className="w-[7%]" />
                    <col className="w-[20%]" />
                    <col className="w-[24%]" />
                    <col className="w-[8%]" />
                    <col className="w-[7.4%]" />
                    <col className="w-[7.4%]" />
                    <col className="w-[7.4%]" />
                    <col className="w-[7.4%]" />
                    <col className="w-[7.4%]" />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#EA9999] text-center font-bold">
                      <th rowSpan={2} className="border border-black py-1 px-1">
                        No.
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1">
                        Kode
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1.5">
                        Tujuan
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1.5">
                        Indikator Kinerja
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1">
                        Satuan
                      </th>
                      <th colSpan={5} className="border border-black py-1 px-1">
                        Target
                      </th>
                    </tr>
                    <tr className="bg-[#EA9999] text-center font-bold">
                      <th className="border border-black py-1 px-1">Tahunan</th>
                      <th className="border border-black py-1 px-1">s.d TW I</th>
                      <th className="border border-black py-1 px-1">
                        s.d TW II
                      </th>
                      <th className="border border-black py-1 px-1">
                        s.d TW III
                      </th>
                      <th className="border border-black py-1 px-1">
                        s.d TW IV
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {renaksiModel.tujuanRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={10}
                          className="border border-black py-4 text-center text-zinc-600"
                        >
                          Belum ada indikator Tujuan aktif pada Data Renstra &amp;
                          Renja.
                        </td>
                      </tr>
                    ) : (
                      renaksiModel.tujuanRows.map((r, idx) => (
                        <tr key={idx}>
                          {r.groupSize > 0 && (
                            <>
                              <td
                                rowSpan={r.groupSize}
                                className="border border-black py-1.5 px-1 text-center align-middle"
                              >
                                {r.no}
                              </td>
                              <td
                                rowSpan={r.groupSize}
                                className="border border-black py-1.5 px-1 text-center align-middle"
                              >
                                {r.kode}
                              </td>
                              <td
                                rowSpan={r.groupSize}
                                className="border border-black py-1.5 px-1.5 align-middle"
                              >
                                {r.nama}
                              </td>
                            </>
                          )}
                          <td className="border border-black py-1.5 px-1.5">
                            {r.indikator}
                          </td>
                          <td className="border border-black py-1.5 px-1 text-center">
                            {r.satuan}
                          </td>
                          <td className="border border-black py-1.5 px-1 text-center">
                            {r.targetTahunan}
                          </td>
                          {r.sdTw.map((val, q) => (
                            <td
                              key={q}
                              className="border border-black py-1.5 px-1 text-center"
                            >
                              {val}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                {/* Tabel 2: Sasaran Strategis */}
                <table className="w-full border-collapse table-fixed border border-black text-[10px]">
                  <colgroup>
                    <col className="w-[4%]" />
                    <col className="w-[7%]" />
                    <col className="w-[20%]" />
                    <col className="w-[24%]" />
                    <col className="w-[8%]" />
                    <col className="w-[7.4%]" />
                    <col className="w-[7.4%]" />
                    <col className="w-[7.4%]" />
                    <col className="w-[7.4%]" />
                    <col className="w-[7.4%]" />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#EA9999] text-center font-bold">
                      <th rowSpan={2} className="border border-black py-1 px-1">
                        No.
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1">
                        Kode
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1.5">
                        Sasaran Strategis
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1.5">
                        Indikator Kinerja
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1">
                        Satuan
                      </th>
                      <th colSpan={5} className="border border-black py-1 px-1">
                        Target
                      </th>
                    </tr>
                    <tr className="bg-[#EA9999] text-center font-bold">
                      <th className="border border-black py-1 px-1">Tahunan</th>
                      <th className="border border-black py-1 px-1">s.d TW I</th>
                      <th className="border border-black py-1 px-1">
                        s.d TW II
                      </th>
                      <th className="border border-black py-1 px-1">
                        s.d TW III
                      </th>
                      <th className="border border-black py-1 px-1">
                        s.d TW IV
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {renaksiModel.sasaranRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={10}
                          className="border border-black py-4 text-center text-zinc-600"
                        >
                          Belum ada indikator Sasaran Strategis aktif pada Data
                          Renstra &amp; Renja.
                        </td>
                      </tr>
                    ) : (
                      renaksiModel.sasaranRows.map((r, idx) => (
                        <tr key={idx}>
                          {r.groupSize > 0 && (
                            <>
                              <td
                                rowSpan={r.groupSize}
                                className="border border-black py-1.5 px-1 text-center align-middle"
                              >
                                {r.no}
                              </td>
                              <td
                                rowSpan={r.groupSize}
                                className="border border-black py-1.5 px-1 text-center align-middle"
                              >
                                {r.kode}
                              </td>
                              <td
                                rowSpan={r.groupSize}
                                className="border border-black py-1.5 px-1.5 align-middle"
                              >
                                {r.nama}
                              </td>
                            </>
                          )}
                          <td className="border border-black py-1.5 px-1.5">
                            {r.indikator}
                          </td>
                          <td className="border border-black py-1.5 px-1 text-center">
                            {r.satuan}
                          </td>
                          <td className="border border-black py-1.5 px-1 text-center">
                            {r.targetTahunan}
                          </td>
                          {r.sdTw.map((val, q) => (
                            <td
                              key={q}
                              className="border border-black py-1.5 px-1 text-center"
                            >
                              {val}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </A4SheetViewport>
          </div>

          {/* Lembar 2+: Tabel Program/Kegiatan/Sub Kegiatan + TTD */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 text-center">
              Halaman 2+ · Tabel Program, Kegiatan &amp; Sub Kegiatan (Hasil cetak PDF otomatis terbagi per halaman A4 Landscape)
            </div>
            <A4SheetViewport
              orientation="landscape"
              zoomMode={isFullscreen ? 'fit' : zoomMode}
              style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
              className="p-8 sm:p-10 text-[10px] leading-[1.3]"
            >
              <div>
                <table className="w-full border-collapse table-fixed border border-black text-[9.5px]">
                  <colgroup>
                    <col className="w-[3.5%]" />
                    <col className="w-[9.5%]" />
                    <col className="w-[18%]" />
                    <col className="w-[25%]" />
                    <col className="w-[7%]" />
                    <col className="w-[5.5%]" />
                    <col className="w-[5%]" />
                    <col className="w-[5%]" />
                    <col className="w-[5%]" />
                    <col className="w-[5%]" />
                    <col className="w-[11.5%]" />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#EA9999] text-center font-bold">
                      <th rowSpan={2} className="border border-black py-1 px-1">
                        No.
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1">
                        Kode
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1.5">
                        Program/ Kegiatan/ Sub Kegiatan
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1.5">
                        Indikator Kinerja
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1">
                        Satuan
                      </th>
                      <th colSpan={5} className="border border-black py-1 px-1">
                        Target
                      </th>
                      <th rowSpan={2} className="border border-black py-1 px-1">
                        Penanggung Jawab
                      </th>
                    </tr>
                    <tr className="bg-[#EA9999] text-center font-bold">
                      <th className="border border-black py-1 px-1">Tahunan</th>
                      <th className="border border-black py-1 px-1">s.d TW I</th>
                      <th className="border border-black py-1 px-1">
                        s.d TW II
                      </th>
                      <th className="border border-black py-1 px-1">
                        s.d TW III
                      </th>
                      <th className="border border-black py-1 px-1">
                        s.d TW IV
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {renaksiModel.cascadingRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={11}
                          className="border border-black py-6 text-center text-zinc-600"
                        >
                          Belum ada data Program, Kegiatan, atau Sub Kegiatan
                          aktif untuk tahapan <strong>{tahapan}</strong> tahun{' '}
                          {selectedYear}.
                        </td>
                      </tr>
                    ) : (
                      renaksiModel.cascadingRows.map((r, idx) => (
                        <tr key={idx} style={getCascadingShadeStyle(r.level)}>
                          <td className="border border-black py-1 px-1 text-center">
                            {r.no}
                          </td>
                          <td className="border border-black py-1 px-1">
                            {r.kode}
                          </td>
                          <td className="border border-black py-1 px-1.5">
                            {r.nama}
                          </td>
                          <td className="border border-black py-1 px-1.5 whitespace-pre-line">
                            {r.indikator}
                          </td>
                          <td className="border border-black py-1 px-1 text-center">
                            {r.satuan}
                          </td>
                          <td className="border border-black py-1 px-1 text-center">
                            {r.targetTahunan}
                          </td>
                          {r.sdTw.map((val, q) => (
                            <td
                              key={q}
                              className="border border-black py-1 px-1 text-center"
                            >
                              {val}
                            </td>
                          ))}
                          <td className="border border-black py-1 px-1 text-center whitespace-pre-line">
                            {r.penanggungJawab}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                {/* Blok TTD 2 Tingkat: Pejabat Struktural + Kepala OPD Terpusat */}
                <div className="mt-6 space-y-5">
                  {renaksiModel.topSignatories.length > 0 && (
                    <table className="w-full border-collapse table-fixed text-[9px] leading-snug">
                      <colgroup>
                        {renaksiModel.topSignatories.map((_, i) => (
                          <col
                            key={i}
                            style={{
                              width: `${(
                                100 / renaksiModel.topSignatories.length
                              ).toFixed(4)}%`,
                            }}
                          />
                        ))}
                      </colgroup>
                      <tbody>
                        <tr>
                          {renaksiModel.topSignatories.map((s, i) => (
                            <td
                              key={i}
                              className={`px-1 align-top ${
                                renaksiModel.ttdAlign === 'left'
                                  ? 'text-left'
                                  : 'text-center'
                              }`}
                            >
                              {s.jabatan}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          {renaksiModel.topSignatories.map((s, i) => (
                            <td
                              key={i}
                              className={`h-24 px-1 align-middle ${
                                renaksiModel.ttdAlign === 'left'
                                  ? 'text-left'
                                  : 'text-center'
                              }`}
                            >
                              {renaksiModel.includeAnchor && (
                                <span className="inline-block font-mono text-[8.5px] px-1.5 py-0.5 rounded bg-amber-50 border border-dashed border-amber-400 text-zinc-900">
                                  {s.anchorTte}
                                </span>
                              )}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          {renaksiModel.topSignatories.map((s, i) => (
                            <td
                              key={i}
                              className={`px-1 align-top font-bold ${
                                renaksiModel.ttdAlign === 'left'
                                  ? 'text-left'
                                  : 'text-center'
                              }`}
                            >
                              {s.nama}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  )}

                  <div className="flex justify-center">
                    <div
                      className={`w-80 text-[10px] leading-snug ${
                        renaksiModel.ttdAlign === 'left'
                          ? 'text-left'
                          : 'text-center'
                      }`}
                    >
                      <div>
                        {renaksiModel.kota}, {renaksiModel.tanggalFormatted}
                      </div>
                      <div>Mengetahui,</div>
                      <div>{renaksiModel.signatory.jabatan}</div>
                      <div
                        className={`h-24 flex items-center ${
                          renaksiModel.ttdAlign === 'left'
                            ? 'justify-start'
                            : 'justify-center'
                        }`}
                      >
                        {renaksiModel.includeAnchor && (
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-amber-50 border border-dashed border-amber-400 text-zinc-900">
                            {renaksiModel.anchorTte}
                          </span>
                        )}
                      </div>
                      <div className="font-bold underline uppercase">
                        {renaksiModel.signatory.nama}
                      </div>
                      {renaksiModel.signatory.nip && (
                        <div>NIP. {renaksiModel.signatory.nip}</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </A4SheetViewport>
          </div>
        </div>
      </div>
    </div>
  );
};
