/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  Maximize2,
  Minimize2,
  AlignCenter,
  AlignLeft,
  Tag,
  Plus,
  Coins,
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
  AngkasDatabaseState,
  RealisasiDatabaseState,
  RenaksiDatabaseState,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
  SignatureAlignType,
} from '../types/renstra';
import {
  buildDokumenRkoModel,
  DEFAULT_RKO_SUMBER_DANA_OPTIONS,
  formatRkoMoneyCell,
  formatRkoRupiah,
  RkoTableBlock,
} from '../utils/dokumenRkoData';
import { printDokumenRkoPdf } from '../utils/dokumenRkoPrint';
import { downloadDokumenRkoDocx } from '../utils/dokumenRkoDocx';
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

interface DokumenRkoPreviewViewProps {
  selectedYear: number;
  tahapan: RenjaTahapanType;
  onChangeTahapan?: (tahapan: RenjaTahapanType) => void;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  angkasState: AngkasDatabaseState;
  realisasiState: RealisasiDatabaseState;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  waliKota?: MasterWaliKota;
}

function getRowShadeStyle(level: RkoTableBlock['level']): React.CSSProperties {
  if (level === 'program') return { backgroundColor: '#FFF2CC' };
  if (level === 'kegiatan') return { backgroundColor: '#D9EAD3' };
  return { backgroundColor: '#FFFFFF' };
}

export const DokumenRkoPreviewView: React.FC<DokumenRkoPreviewViewProps> = ({
  selectedYear,
  tahapan,
  onChangeTahapan,
  tujuans,
  programs,
  renjaState,
  renaksiState,
  angkasState,
  realisasiState,
  bidangList,
  pegawaiList,
  waliKota,
}) => {
  const [sumberDanaList, setSumberDanaList] = useState<string[]>(['DAU']);
  const [customSumberInput, setCustomSumberInput] = useState<string>('');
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

  const toggleSumberDana = (source: string) => {
    setSumberDanaList((prev) => {
      if (prev.includes(source)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== source);
      }
      return [...prev, source];
    });
  };

  const handleAddCustomSumber = () => {
    const clean = customSumberInput.trim();
    if (!clean) return;
    setSumberDanaList((prev) =>
      prev.includes(clean) ? prev : [...prev, clean]
    );
    setCustomSumberInput('');
  };

  const allSumberOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_RKO_SUMBER_DANA_OPTIONS);
    sumberDanaList.forEach((s) => set.add(s));
    return Array.from(set);
  }, [sumberDanaList]);

  const rkoModel = useMemo(
    () =>
      buildDokumenRkoModel({
        tujuans,
        programs,
        renjaState,
        renaksiState,
        angkasState,
        realisasiState,
        bidangList,
        pegawaiList,
        waliKota,
        selectedYear,
        tahapan,
        kopImageUrl,
        sumberDanaList,
        ttdAlign,
        includeAnchor,
        anchorTte,
      }),
    [
      tujuans,
      programs,
      renjaState,
      renaksiState,
      angkasState,
      realisasiState,
      bidangList,
      pegawaiList,
      waliKota,
      selectedYear,
      tahapan,
      kopImageUrl,
      sumberDanaList,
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
              <FileSpreadsheet
                className="w-4 h-4 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <span className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                Draft Dokumen RKO ({tahapan} {selectedYear})
              </span>
            </div>

            {onChangeTahapan && (
              <div
                role="group"
                aria-label="Tahapan Dokumen RKO"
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
              onClick={() => printDokumenRkoPdf(rkoModel)}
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
                  await downloadDokumenRkoDocx(rkoModel);
                } finally {
                  setIsDownloadingDocx(false);
                }
              }}
              title="Unduh Dokumen RKO dalam format Microsoft Word (.docx)"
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

        {/* Parameter Bar: Sumber Anggaran, Perataan TTD & Anchor TTE */}
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2.5">
          <div>
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sumber Dana Default (jika kosong di Renja)</span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <div
                role="group"
                aria-label="Pilih Sumber Anggaran"
                className="inline-flex flex-wrap items-center gap-1 p-0.5 min-h-9 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
              >
                {allSumberOptions.map((src) => {
                  const active = sumberDanaList.includes(src);
                  return (
                    <button
                      key={src}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSumberDana(src)}
                      className={`h-7.5 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                          : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      {src}
                    </button>
                  );
                })}
              </div>
              <div className="inline-flex items-center gap-1">
                <input
                  type="text"
                  aria-label="Tambah sumber dana lain"
                  value={customSumberInput}
                  onChange={(e) => setCustomSumberInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomSumber();
                    }
                  }}
                  placeholder="Sumber lain..."
                  className="h-9 w-28 px-2.5 text-xs rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={handleAddCustomSumber}
                  aria-label="Tambahkan sumber dana"
                  className="h-9 px-2.5 inline-flex items-center gap-1 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tambah</span>
                </button>
              </div>
            </div>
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
              <FileSpreadsheet
                className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <span className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                {rkoModel.titleLine1} · {rkoModel.titleLine2}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => printDokumenRkoPdf(rkoModel)}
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
            Pratinjau Dokumen RKO (A4 Landscape 297 &times; 210 mm · Total Pagu:{' '}
            {formatRkoRupiah(rkoModel.totalAnggaran)})
          </div>

          <A4SheetViewport
            orientation="landscape"
            zoomMode={isFullscreen ? 'fit' : zoomMode}
            style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
            className="p-6 sm:p-8 text-[9px] leading-[1.28]"
          >
            <div className="mb-2.5">
              <img
                src={rkoModel.kopImageUrl}
                alt="Kop Surat"
                className="w-full max-h-[88px] object-contain mx-auto block"
              />
            </div>

            <div className="text-center font-bold mb-2">
              <div className="text-[11px] tracking-wide">{rkoModel.titleLine1}</div>
              <div className="text-[10.5px] mt-0.5">{rkoModel.titleLine2}</div>
            </div>

            <table className="w-full border-collapse table-fixed border border-black text-[8.5px]">
              <colgroup>
                <col className="w-[15.5%]" />
                <col className="w-[19.5%]" />
                <col className="w-[9%]" />
                <col className="w-[6%]" />
                <col className="w-[6.5%]" />
                <col className="w-[9.5%]" />
                <col className="w-[6.25%]" />
                <col className="w-[6.25%]" />
                <col className="w-[6.25%]" />
                <col className="w-[6.25%]" />
                <col className="w-[9%]" />
              </colgroup>
              <thead>
                <tr className="bg-[#C9C9C9] text-center font-bold">
                  <th className="border border-black py-1 px-1">
                    PROGRAM/KEGIATAN/SUB KEGIATAN
                  </th>
                  <th className="border border-black py-1 px-1">
                    INDIKATOR KINERJA
                  </th>
                  <th className="border border-black py-1 px-1">ANGGARAN</th>
                  <th className="border border-black py-1 px-1">
                    SUMBER ANGGARAN
                  </th>
                  <th className="border border-black py-1 px-1">
                    TARGET FISIK TAHUNAN
                  </th>
                  <th className="border border-black py-1 px-1">JENIS TARGET</th>
                  <th className="border border-black py-1 px-1">TRIWULAN I</th>
                  <th className="border border-black py-1 px-1">TRIWULAN II</th>
                  <th className="border border-black py-1 px-1">
                    TRIWULAN III
                  </th>
                  <th className="border border-black py-1 px-1">TRIWULAN IV</th>
                  <th className="border border-black py-1 px-1">
                    PENANGGUNG JAWAB
                  </th>
                </tr>
                <tr className="bg-[#D9D9D9] text-center font-bold">
                  <th className="border border-black py-0.5">1</th>
                  <th className="border border-black py-0.5">2</th>
                  <th className="border border-black py-0.5">3</th>
                  <th className="border border-black py-0.5">4</th>
                  <th className="border border-black py-0.5">5</th>
                  <th className="border border-black py-0.5">6</th>
                  <th className="border border-black py-0.5">7</th>
                  <th className="border border-black py-0.5">8</th>
                  <th className="border border-black py-0.5">9</th>
                  <th className="border border-black py-0.5">10</th>
                  <th className="border border-black py-0.5">11</th>
                </tr>
              </thead>

              {rkoModel.blocks.length === 0 ? (
                <tbody>
                  <tr>
                    <td
                      colSpan={11}
                      className="border border-black py-6 px-3 text-center text-zinc-600"
                    >
                      Belum ada data Renja atau Angkas aktif untuk tahapan{' '}
                      <strong>{tahapan}</strong> tahun {selectedYear}. Silakan
                      aktifkan atau lengkapi sub kegiatan pada menu Data Renja
                      dan Data Angkas.
                    </td>
                  </tr>
                </tbody>
              ) : (
                rkoModel.blocks.map((blk, bIdx) => {
                  const isBoldLevel =
                    blk.level === 'program' || blk.level === 'kegiatan';
                  const shade = getRowShadeStyle(blk.level);
                  const weightCls = isBoldLevel ? 'font-bold' : 'font-normal';
                  return (
                    <tbody key={`${blk.level}-${blk.kode}-${bIdx}`}>
                      <tr style={shade}>
                        <td
                          rowSpan={4}
                          style={shade}
                          className={`border border-black py-1 px-1.5 align-middle ${weightCls}`}
                        >
                          {blk.nama}
                        </td>
                        <td
                          rowSpan={4}
                          style={shade}
                          className={`border border-black py-1 px-1.5 align-middle whitespace-pre-line ${weightCls}`}
                        >
                          <div className="space-y-1.5">
                            {blk.indicators.map((ind, iIdx) => (
                              <div key={iIdx}>{ind.indikator}</div>
                            ))}
                          </div>
                        </td>
                        <td
                          rowSpan={4}
                          style={shade}
                          className={`border border-black py-1 px-1.5 align-middle text-right tabular-nums whitespace-nowrap ${weightCls}`}
                        >
                          {formatRkoRupiah(blk.anggaran)}
                        </td>
                        <td
                          rowSpan={4}
                          style={shade}
                          className={`border border-black py-1 px-1 align-middle text-center ${weightCls}`}
                        >
                          {blk.sumberAnggaran}
                        </td>
                        <td
                          rowSpan={4}
                          style={shade}
                          className={`border border-black py-1 px-1 align-middle text-center ${weightCls}`}
                        >
                          <div className="space-y-1">
                            {blk.indicators.map((ind, iIdx) => (
                              <div key={iIdx}>{ind.targetFisikTahunan}</div>
                            ))}
                          </div>
                        </td>
                        <td
                          style={shade}
                          className={`border border-black py-0.5 px-1 text-left ${weightCls}`}
                        >
                          Target Fisik
                        </td>
                        {[0, 1, 2, 3].map((q) => (
                          <td
                            key={q}
                            style={shade}
                            className={`border border-black py-0.5 px-1 text-right tabular-nums ${weightCls}`}
                          >
                            <div className="space-y-1">
                              {blk.indicators.map((ind, iIdx) => (
                                <div key={iIdx}>{ind.fisikTw[q]}</div>
                              ))}
                            </div>
                          </td>
                        ))}
                        <td
                          rowSpan={4}
                          style={shade}
                          className={`border border-black py-1 px-1 align-middle text-center ${weightCls}`}
                        >
                          <div className="space-y-1">
                            {blk.penanggungJawabLines.map((pj, pIdx) => (
                              <div key={pIdx}>{pj}</div>
                            ))}
                          </div>
                        </td>
                      </tr>
                      <tr style={shade}>
                        <td
                          style={shade}
                          className={`border border-black py-0.5 px-1 text-left ${weightCls}`}
                        >
                          Target Keuangan
                        </td>
                        {[0, 1, 2, 3].map((q) => (
                          <td
                            key={q}
                            style={shade}
                            className={`border border-black py-0.5 px-1 text-right tabular-nums ${weightCls}`}
                          >
                            {formatRkoMoneyCell(blk.keuanganTw[q])}
                          </td>
                        ))}
                      </tr>
                      <tr style={shade}>
                        <td
                          style={shade}
                          className={`border border-black py-0.5 px-1 text-left ${weightCls}`}
                        >
                          Target Fisik Akumulatif
                        </td>
                        {[0, 1, 2, 3].map((q) => (
                          <td
                            key={q}
                            style={shade}
                            className={`border border-black py-0.5 px-1 text-right tabular-nums ${weightCls}`}
                          >
                            <div className="space-y-1">
                              {blk.indicators.map((ind, iIdx) => (
                                <div key={iIdx}>{ind.fisikAkumTw[q]}</div>
                              ))}
                            </div>
                          </td>
                        ))}
                      </tr>
                      <tr style={shade}>
                        <td
                          style={shade}
                          className={`border border-black py-0.5 px-1 text-left ${weightCls}`}
                        >
                          Target Keuangan Akumulatif
                        </td>
                        {[0, 1, 2, 3].map((q) => (
                          <td
                            key={q}
                            style={shade}
                            className={`border border-black py-0.5 px-1 text-right tabular-nums ${weightCls}`}
                          >
                            {formatRkoMoneyCell(blk.keuanganAkumTw[q])}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  );
                })
              )}
            </table>

            {/* Bottom-Right Signatory Block */}
            <div className="mt-6 flex justify-end">
              <div
                className={`w-80 text-[10px] leading-snug ${
                  rkoModel.ttdAlign === 'left' ? 'text-left' : 'text-center'
                }`}
              >
                <div className="font-bold whitespace-pre-line">
                  {rkoModel.signatory.jabatanUpper}
                </div>
                <div
                  className={`h-24 flex items-center ${
                    rkoModel.ttdAlign === 'left'
                      ? 'justify-start'
                      : 'justify-center'
                  }`}
                >
                  {rkoModel.includeAnchor && (
                    <span className="font-mono text-[9.5px] px-2 py-0.5 rounded bg-amber-50 border border-dashed border-amber-400 text-zinc-900">
                      {rkoModel.anchorTte}
                    </span>
                  )}
                </div>
                <div className="font-bold underline uppercase">
                  {rkoModel.signatory.nama}
                </div>
                <div>{rkoModel.signatory.pangkatClean}</div>
                {rkoModel.signatory.nip && (
                  <div>NIP: {rkoModel.signatory.nip}</div>
                )}
              </div>
            </div>
          </A4SheetViewport>
        </div>
      </div>
    </div>
  );
};
