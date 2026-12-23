/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileCheck2,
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
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
  SignatureAlignType,
} from '../types/renstra';
import {
  buildDokumenRktModel,
  RktDataSourceMode,
} from '../utils/dokumenRktData';
import { printDokumenRktPdf } from '../utils/dokumenRktPrint';
import { downloadDokumenRktDocx } from '../utils/dokumenRktDocx';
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

interface DokumenRktPreviewViewProps {
  selectedYear: number;
  tahapan: RenjaTahapanType;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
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

export const DokumenRktPreviewView: React.FC<DokumenRktPreviewViewProps> = ({
  selectedYear,
  tahapan,
  tujuans,
  programs,
  renjaState,
  bidangList,
  pegawaiList,
  waliKota,
}) => {
  const [sourceMode, setSourceMode] = useState<RktDataSourceMode>('auto');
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
  const [anchorTte, setAnchorTte] = useState<string>('${ttd_pengirim}');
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

  const rktModel = useMemo(
    () =>
      buildDokumenRktModel({
        tujuans,
        programs,
        renjaState,
        bidangList,
        pegawaiList,
        waliKota,
        selectedYear,
        sourceMode,
        tahapan,
        tanggalIso,
        kopImageUrl,
        ttdAlign,
        includeAnchor,
        anchorTte,
      }),
    [
      tujuans,
      programs,
      renjaState,
      bidangList,
      pegawaiList,
      waliKota,
      selectedYear,
      sourceMode,
      tahapan,
      tanggalIso,
      kopImageUrl,
      ttdAlign,
      includeAnchor,
      anchorTte,
    ]
  );

  return (
    <div className="space-y-4 text-zinc-900 dark:text-zinc-100 w-full max-w-full">
      {/* Toolbar */}
      <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
                <FileCheck2 className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100 leading-tight">
                  Dokumen RKT ({selectedYear})
                </h2>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  Sumber aktif: {rktModel.resolvedSource} ({rktModel.rows.length}{' '}
                  baris kegiatan)
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label="Pilih Sumber Data RKT"
              className="inline-flex flex-wrap items-center h-9 p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
            >
              {(
                [
                  { id: 'auto', label: 'Otomatis' },
                  { id: 'renstra', label: 'Renstra' },
                  { id: 'Penetapan', label: 'Penetapan' },
                  { id: 'Perubahan', label: 'Perubahan' },
                ] as { id: RktDataSourceMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={sourceMode === opt.id}
                  onClick={() => setSourceMode(opt.id)}
                  className={`h-7.5 px-2.5 text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
                    sourceMode === opt.id
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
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
              onClick={() => printDokumenRktPdf(rktModel)}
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
                  await downloadDokumenRktDocx(rktModel);
                } finally {
                  setIsDownloadingDocx(false);
                }
              }}
              title="Unduh Dokumen RKT dalam format Microsoft Word (.docx)"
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
              title="Ganti gambar Kop Surat (berlaku untuk RKT, RKO, & Renaksi)"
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
          <div>
            <label
              htmlFor="rkt-tanggal-input"
              className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1"
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tanggal Dokumen</span>
            </label>
            <input
              id="rkt-tanggal-input"
              type="date"
              value={tanggalIso}
              onChange={(e) => setTanggalIso(e.target.value)}
              className="h-9 px-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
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
                onChange={(e) => setAnchorTte(e.target.value)}
                className="h-9 w-40 px-2.5 text-[11px] font-mono font-semibold rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
              />
            )}
          </div>
        </div>
      </div>

      {/* Live Scrollable A4 Landscape Preview Canvas */}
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
              <FileCheck2
                className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <span className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                {rktModel.titleLine1} · {rktModel.titleLine2}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => printDokumenRktPdf(rktModel)}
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
          <div className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 text-center">
            Pratinjau Dokumen RKT (A4 Landscape 297 &times; 210 mm · Sumber Data:{' '}
            {rktModel.resolvedSource})
          </div>

          <A4SheetViewport
            orientation="landscape"
            zoomMode={isFullscreen ? 'fit' : zoomMode}
            style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
            className="p-6 sm:p-8 text-[9.2px] leading-[1.3]"
          >
            {/* KOP SURAT GAMBAR */}
            <div className="mb-2.5">
              <img
                src={rktModel.kopImageUrl}
                alt="Kop Surat"
                className="w-full max-h-24 object-contain mx-auto block"
              />
            </div>

            {/* Title Block (3 lines) */}
            <div className="text-center font-bold mb-3 space-y-0.5 text-[11px]">
              <div>{rktModel.titleLine1}</div>
              <div>{rktModel.titleLine2}</div>
              <div>{rktModel.titleLine3}</div>
            </div>

            {/* 8-Column RKT Table */}
            <table className="w-full border-collapse border border-black table-fixed text-[8.8px] leading-[1.28]">
              <colgroup>
                <col style={{ width: '10.5%' }} />
                <col style={{ width: '12.5%' }} />
                <col style={{ width: '10.5%' }} />
                <col style={{ width: '12.5%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '15%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '15%' }} />
              </colgroup>
              <thead>
                <tr style={{ backgroundColor: '#F4CCCC' }} className="font-bold text-center">
                  <th colSpan={2} className="border border-black py-1.5 px-1.5">
                    TUJUAN
                  </th>
                  <th colSpan={2} className="border border-black py-1.5 px-1.5">
                    SASARAN STRATEGIS
                  </th>
                  <th colSpan={2} className="border border-black py-1.5 px-1.5">
                    PROGRAM
                  </th>
                  <th colSpan={2} className="border border-black py-1.5 px-1.5">
                    KEGIATAN
                  </th>
                </tr>
                <tr style={{ backgroundColor: '#F4CCCC' }} className="italic text-center font-normal">
                  <th className="border border-black py-1 px-1">Uraian</th>
                  <th className="border border-black py-1 px-1">
                    Indikator Tujuan dan Target
                  </th>
                  <th className="border border-black py-1 px-1">Uraian</th>
                  <th className="border border-black py-1 px-1">
                    Indikator Sasaran dan Target
                  </th>
                  <th className="border border-black py-1 px-1">Uraian</th>
                  <th className="border border-black py-1 px-1">
                    Indikator Program dan Target
                  </th>
                  <th className="border border-black py-1 px-1">Uraian</th>
                  <th className="border border-black py-1 px-1">
                    Indikator Kegiatan dan Target
                  </th>
                </tr>
              </thead>
              <tbody>
                {rktModel.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="border border-black py-6 text-center text-zinc-600"
                    >
                      Belum ada data cascading Tujuan, Sasaran, Program, dan
                      Kegiatan untuk tahun ini.
                    </td>
                  </tr>
                ) : (
                  rktModel.rows.map((r, idx) => (
                    <tr key={idx} className="align-top">
                      <td className="border border-black py-1 px-1.5 break-words">
                        {r.showTujuan ? r.tujuanUraian : ''}
                      </td>
                      <td className="border border-black py-1 px-1.5 break-words">
                        {r.showIndTujuan && (
                          <div>
                            <div>{r.indTujuanNama}</div>
                            <div className="font-bold">
                              Target : {r.indTujuanTarget}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="border border-black py-1 px-1.5 break-words">
                        {r.showSasaran ? r.sasaranUraian : ''}
                      </td>
                      <td className="border border-black py-1 px-1.5 break-words">
                        {r.showIndSasaran && (
                          <div>
                            <div>{r.indSasaranNama}</div>
                            <div className="font-bold">
                              Target : {r.indSasaranTarget}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="border border-black py-1 px-1.5 break-words">
                        {r.showProgram ? r.programUraian : ''}
                      </td>
                      <td className="border border-black py-1 px-1.5 break-words">
                        {r.showIndProgram && (
                          <div>
                            <div>{r.indProgramNama}</div>
                            <div className="font-bold">
                              Target : {r.indProgramTarget}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="border border-black py-1 px-1.5 break-words">
                        {r.kegiatanUraian}
                      </td>
                      <td className="border border-black py-1 px-1.5 break-words">
                        <div>
                          <div>{r.indKegiatanNama}</div>
                          <div className="font-bold">
                            Target : {r.indKegiatanTarget}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Bottom-Right Signatory Block */}
            <div className="mt-6 flex justify-end">
              <div
                className={`w-80 text-[10px] leading-snug ${
                  rktModel.ttdAlign === 'left' ? 'text-left' : 'text-center'
                }`}
              >
                <div>
                  {rktModel.kota}, {rktModel.tanggalFormatted}
                </div>
                <div className="font-bold whitespace-pre-line">
                  {rktModel.signatory.jabatan}
                </div>
                <div
                  className={`h-24 flex items-center ${
                    rktModel.ttdAlign === 'left'
                      ? 'justify-start'
                      : 'justify-center'
                  }`}
                >
                  {rktModel.includeAnchor && (
                    <span className="font-mono text-[9.5px] px-2 py-0.5 rounded bg-amber-50 border border-dashed border-amber-400 text-zinc-900">
                      {rktModel.anchorTte}
                    </span>
                  )}
                </div>
                <div className="font-bold underline uppercase">
                  {rktModel.signatory.nama}
                </div>
                {rktModel.signatory.nip && (
                  <div>NIP. {rktModel.signatory.nip}</div>
                )}
              </div>
            </div>
          </A4SheetViewport>
        </div>
      </div>
    </div>
  );
};
