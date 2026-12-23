/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  Save,
  Edit3,
  Eye,
  Plus,
  Clock,
} from 'lucide-react';
import {
  RenjaSubkegiatanRecord,
  RenjaTahapanType,
  RenaksiTipeIndikator,
  RealisasiFormulaType,
} from '../types/renstra';
import { formatRupiah } from '../utils/cascadingRenstraData';
import { getDefaultDetailFormulaInfo } from '../utils/renjaData';
import {
  appendSumberDanaToken,
  DEFAULT_RKO_SUMBER_DANA_OPTIONS,
  formatSumberDanaComma,
  parseSumberDanaString,
  toggleSumberDanaToken,
} from '../utils/dokumenRkoData';
import { MasterBidang, MasterPegawai } from '../types/master';
import { formatAuditStamp } from '../utils/auditTrail';
import { ModalPortal } from './ModalPortal';

interface RenjaDetailModalProps {
  tahapan: RenjaTahapanType;
  record: RenjaSubkegiatanRecord;
  penetapanReferenceRecord: RenjaSubkegiatanRecord;
  renstraReference?: { target: number | string; pagu: number };
  parentKegiatanNama?: string;
  parentProgramNama?: string;
  selectedYear: number;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  isEditable?: boolean;
  initialViewMode?: 'detail' | 'edit';
  onClose: () => void;
  onSaveRecord: (tahapan: RenjaTahapanType, updatedRecord: RenjaSubkegiatanRecord) => void;
}

export const RenjaDetailModal: React.FC<RenjaDetailModalProps> = ({
  tahapan,
  record,
  penetapanReferenceRecord,
  renstraReference,
  parentKegiatanNama,
  parentProgramNama,
  selectedYear,
  bidangList,
  pegawaiList,
  isEditable = true,
  initialViewMode,
  onClose,
  onSaveRecord,
}) => {
  const [viewMode, setViewMode] = useState<'detail' | 'edit'>(
    !isEditable ? 'detail' : initialViewMode || 'edit'
  );

  const [outputSubkegiatan, setOutputSubkegiatan] = useState<string>(
    record.outputSubkegiatan || record.indikator
  );
  const [targetVal, setTargetVal] = useState<string>(
    String(record.target ?? '').replace(/,/g, '.')
  );
  const [satuanVal, setSatuanVal] = useState<string>(record.satuan || '');
  const [paguVal, setPaguVal] = useState<number>(record.pagu);
  const [sumberDanaVal, setSumberDanaVal] = useState<string>(
    record.sumberDana || 'DAU'
  );
  const [newSumberInput, setNewSumberInput] = useState<string>('');
  const [tipeIndikatorVal, setTipeIndikatorVal] = useState<RenaksiTipeIndikator>(
    record.tipeIndikator || 'akumulatif'
  );
  const [formulaVal, setFormulaVal] = useState<RealisasiFormulaType>(
    record.formula || 'nilai_tunggal'
  );
  const defaultFormulaInfo = getDefaultDetailFormulaInfo(
    'subkegiatan',
    record.subkegiatanKode,
    record.indikator,
    record.formula || 'nilai_tunggal'
  );
  const [detailFormulaVal, setDetailFormulaVal] = useState<string>(
    record.detailFormula || defaultFormulaInfo.detailFormula || ''
  );
  const [tipeCapaianVal, setTipeCapaianVal] = useState<string>(
    record.tipeCapaian || 'Semakin Tinggi Semakin Baik'
  );
  const [sumberDataVal, setSumberDataVal] = useState<string>(
    record.sumberData || 'BKPSDM'
  );
  const [pembilangVal, setPembilangVal] = useState<string>(
    record.rasioLabelPembilang || defaultFormulaInfo.pembilang || ''
  );
  const [penyebutVal, setPenyebutVal] = useState<string>(
    record.rasioLabelPenyebut || defaultFormulaInfo.penyebut || ''
  );
  const [catatan, setCatatan] = useState<string>(record.catatan || '');

  const refLabel = tahapan === 'Perubahan' ? 'Penetapan' : 'Renstra';
  const refTarget =
    tahapan === 'Perubahan'
      ? penetapanReferenceRecord.target
      : renstraReference?.target ?? 0;
  const refPagu =
    tahapan === 'Perubahan'
      ? penetapanReferenceRecord.pagu
      : renstraReference?.pagu ?? 0;

  const selisihPagu = paguVal - refPagu;
  const numTargetCur = Number(targetVal);
  const numTargetRef = Number(refTarget);
  const isTargetNumeric =
    !isNaN(numTargetCur) &&
    !isNaN(numTargetRef) &&
    String(targetVal).trim() !== '' &&
    String(refTarget).trim() !== '';
  const selisihTarget = isTargetNumeric
    ? Math.round((numTargetCur - numTargetRef + Number.EPSILON) * 100) / 100
    : 0;

  const initialNips =
    record.pengampuNips && record.pengampuNips.length > 0
      ? [...record.pengampuNips]
      : record.pengampuNip
      ? [record.pengampuNip]
      : [];

  const selectedBidangObj = bidangList.find((b) => b.id === record.bidangId);
  const selectedPegawaiObjs = initialNips
    .map((nip) => pegawaiList.find((p) => p.nip === nip))
    .filter((p): p is MasterPegawai => Boolean(p));

  const activeSumberTokens = parseSumberDanaString(sumberDanaVal);
  const sumberDanaChipOptions = Array.from(
    new Set<string>([...DEFAULT_RKO_SUMBER_DANA_OPTIONS, ...activeSumberTokens])
  );

  const handleAppendSumberDana = () => {
    const clean = newSumberInput.trim();
    if (!clean) return;
    setSumberDanaVal((prev) => appendSumberDanaToken(prev, clean) || 'DAU');
    setNewSumberInput('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditable) return;
    const numPagu = Number(paguVal) || 0;
    const cleanTargetStr = String(targetVal).trim().replace(/,/g, '.');
    const parsedTarget =
      cleanTargetStr === ''
        ? 0
        : isNaN(Number(cleanTargetStr))
        ? cleanTargetStr
        : Number(cleanTargetStr);
    const updated: RenjaSubkegiatanRecord = {
      ...record,
      outputSubkegiatan: outputSubkegiatan.trim() || record.indikator,
      satuan: satuanVal.trim() || record.satuan,
      target: parsedTarget,
      pagu: numPagu,
      sumberDana:
        formatSumberDanaComma(parseSumberDanaString(sumberDanaVal)) || 'DAU',
      tipeIndikator: tipeIndikatorVal,
      formula: formulaVal,
      detailFormula: detailFormulaVal.trim(),
      tipeCapaian: tipeCapaianVal.trim() || 'Semakin Tinggi Semakin Baik',
      sumberData: sumberDataVal.trim() || 'BKPSDM',
      rasioLabelPembilang:
        formulaVal === 'rasio_persentase' ? pembilangVal.trim() : undefined,
      rasioLabelPenyebut:
        formulaVal === 'rasio_persentase' ? penyebutVal.trim() : undefined,
      isActive:
        numPagu > 0 || Number(parsedTarget) > 0
          ? true
          : record.isActive ?? false,
      catatan: catatan.trim(),
    };
    onSaveRecord(tahapan, updated);
    onClose();
  };

  const isDetailMode = !isEditable || viewMode === 'detail';

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass={isDetailMode ? 'max-w-xl' : 'max-w-2xl'}
      ariaLabelledBy="renja-detail-title"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="text-xs font-mono text-amber-300 font-bold">
            {record.subkegiatanKode} · RENJA {tahapan.toUpperCase()} {selectedYear}
          </div>
          <h2
            id="renja-detail-title"
            className="text-base font-bold text-zinc-100 truncate mt-0.5"
          >
            {record.nama}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isEditable && (
            <button
              type="button"
              onClick={() => setViewMode(isDetailMode ? 'edit' : 'detail')}
              className="min-h-8 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 border border-zinc-700"
            >
              {isDetailMode ? (
                <>
                  <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Ubah Data</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-amber-400" />
                  <span>Ringkasan</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela rincian Renja"
            className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* MODE RINGKAS (DETAIL BACA TANPA INPUT DISABLED) */}
      {isDetailMode ? (
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {(parentProgramNama || parentKegiatanNama) && (
            <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1 text-[11px]">
              {parentProgramNama && (
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400">Program: </span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                    {parentProgramNama}
                  </span>
                </div>
              )}
              {parentKegiatanNama && (
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400">Kegiatan: </span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                    {parentKegiatanNama}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Indikator & Output */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400">
                Indikator Sub Kegiatan
              </div>
              <div className="font-bold text-zinc-900 dark:text-zinc-100 mt-1 leading-snug">
                {record.indikator}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400">
                Output Sub Kegiatan
              </div>
              <div className="font-bold text-zinc-900 dark:text-zinc-100 mt-1 leading-snug">
                {outputSubkegiatan}
              </div>
            </div>
          </div>

          {/* Target & Pagu Card */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950">
              <div className="text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                Target Kinerja ({tahapan})
              </div>
              <div className="text-base font-mono font-extrabold text-zinc-900 dark:text-zinc-100 mt-1">
                {targetVal} <span className="text-xs font-sans font-semibold">{satuanVal || record.satuan}</span>
              </div>
              <div className="mt-1 text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                {refLabel}: {refTarget} {satuanVal || record.satuan}
                {isTargetNumeric && selisihTarget !== 0 && (
                  <span
                    className={`ml-1.5 font-bold ${
                      selisihTarget > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    ({selisihTarget > 0 ? `+${selisihTarget}` : selisihTarget})
                  </span>
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950">
              <div className="text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                Pagu Anggaran ({tahapan})
              </div>
              <div className="text-base font-mono font-extrabold text-amber-700 dark:text-amber-400 mt-1">
                {formatRupiah(paguVal)}
              </div>
              <div className="mt-1 text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                {refLabel}: {formatRupiah(refPagu)}
                {selisihPagu !== 0 && (
                  <span
                    className={`ml-1.5 font-bold ${
                      selisihPagu > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    ({selisihPagu > 0 ? `+${formatRupiah(selisihPagu)}` : formatRupiah(selisihPagu)})
                  </span>
                )}
              </div>
              <div className="mt-1.5 pt-1.5 border-t border-zinc-200/80 dark:border-zinc-800 text-[11px] text-zinc-700 dark:text-zinc-300">
                Sumber Dana:{' '}
                <strong className="font-mono text-zinc-900 dark:text-zinc-100">
                  {sumberDanaVal || 'DAU'}
                </strong>
              </div>
            </div>
          </div>

          {/* Bidang & Daftar Pengampu (Ringkas) */}
          <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400">
                Bidang Pelaksana
              </span>
              <span className="font-bold text-zinc-900 dark:text-zinc-100">
                {selectedBidangObj
                  ? `${selectedBidangObj.nama} (${selectedBidangObj.singkatan})`
                  : 'Belum ditentukan'}
              </span>
            </div>

            <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800">
              <div className="text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 mb-1.5">
                Pegawai Pengampu Indikator ({selectedPegawaiObjs.length})
              </div>
              {selectedPegawaiObjs.length === 0 ? (
                <div className="text-zinc-400 dark:text-zinc-500 italic">
                  Belum ada pegawai pengampu yang ditetapkan.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {selectedPegawaiObjs.map((peg) => (
                    <span
                      key={peg.id}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-900 dark:text-amber-300 border border-amber-500/30 font-semibold text-[11px]"
                    >
                      {peg.nama}
                    </span>
                  ))}
                </div>
              )}
              {formatAuditStamp(record.updatedAt, record.updatedBy) && (
                <div className="inline-flex items-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-400 pt-2">
                  <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{formatAuditStamp(record.updatedAt, record.updatedBy)}</span>
                </div>
              )}
            </div>
          </div>

          {detailFormulaVal && (
            <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1.5">
              <span className="text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400 block">
                Detail Formula Capaian ({formulaVal.replace(/_/g, ' ')})
              </span>
              <p className="text-zinc-800 dark:text-zinc-200 leading-relaxed">
                {detailFormulaVal}
              </p>
              {formulaVal === 'rasio_persentase' &&
                (pembilangVal || penyebutVal) && (
                  <div className="pt-1.5 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-zinc-600 dark:text-zinc-400">
                        Pembilang:{' '}
                      </span>
                      <strong className="text-zinc-900 dark:text-zinc-100">
                        {pembilangVal || '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-zinc-600 dark:text-zinc-400">
                        Penyebut:{' '}
                      </span>
                      <strong className="text-zinc-900 dark:text-zinc-100">
                        {penyebutVal || '-'}
                      </strong>
                    </div>
                  </div>
                )}
            </div>
          )}

          {catatan && (
            <div className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-500/30">
              <span className="text-[10px] font-mono uppercase text-amber-800 dark:text-amber-300 block">
                Catatan
              </span>
              <p className="text-zinc-800 dark:text-zinc-200 mt-0.5">{catatan}</p>
            </div>
          )}
        </div>
      ) : (
        /* MODE EDIT FORM */
        <form
          id="renja-record-form"
          onSubmit={handleSave}
          className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
        >
          <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-zinc-600 dark:text-zinc-400">Indikator: </span>
              <strong className="text-zinc-900 dark:text-zinc-100">{record.indikator}</strong>
            </div>
            <div className="font-mono text-[11px] shrink-0">
              <span>{refLabel}: {formatRupiah(refPagu)}</span>
              <span className="mx-1.5">·</span>
              <span
                className={
                  selisihPagu >= 0
                    ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                    : 'text-rose-600 dark:text-rose-400 font-bold'
                }
              >
                Selisih: {selisihPagu > 0 ? `+${formatRupiah(selisihPagu)}` : formatRupiah(selisihPagu)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="renja-target-input"
                className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
              >
                Target Kinerja
              </label>
              <input
                id="renja-target-input"
                type="text"
                inputMode="decimal"
                placeholder="Desimal pakai titik, mis. 99.48"
                value={targetVal}
                onChange={(e) => setTargetVal(e.target.value.replace(/,/g, '.'))}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-sm font-mono font-bold"
              />
            </div>

            <div>
              <label
                htmlFor="renja-satuan-input"
                className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
              >
                Satuan
              </label>
              <input
                id="renja-satuan-input"
                type="text"
                value={satuanVal}
                onChange={(e) => setSatuanVal(e.target.value)}
                placeholder="Contoh: Dokumen, Laporan, %"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-sm font-semibold"
              />
            </div>

            <div>
              <label
                htmlFor="renja-pagu-input"
                className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
              >
                Pagu Anggaran (Rp)
              </label>
              <input
                id="renja-pagu-input"
                type="text"
                inputMode="numeric"
                value={paguVal}
                onChange={(e) => {
                  const cleanDigits = e.target.value.replace(/[^\d]/g, '');
                  setPaguVal(cleanDigits === '' ? 0 : Number(cleanDigits));
                }}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-sm font-mono font-bold"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="renja-sumber-dana-input"
                className="font-semibold text-zinc-800 dark:text-zinc-200"
              >
                Sumber Dana (Dokumen RKO)
              </label>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Pisahkan lebih dari satu sumber dengan koma (mis. DAU, PAD)
              </span>
            </div>
            <input
              id="renja-sumber-dana-input"
              type="text"
              value={sumberDanaVal}
              onChange={(e) => setSumberDanaVal(e.target.value)}
              placeholder="Contoh: DAU, PAD"
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono font-semibold"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Pilih Sumber Dana Cepat"
                className="flex flex-wrap items-center gap-1.5"
              >
                {sumberDanaChipOptions.map((src) => {
                  const active = activeSumberTokens.some(
                    (tok) => tok.toLowerCase() === src.toLowerCase()
                  );
                  return (
                    <button
                      key={src}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setSumberDanaVal((prev) =>
                          toggleSumberDanaToken(prev, src)
                        )
                      }
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                          : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800'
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
                  aria-label="Tambah sumber dana baru"
                  value={newSumberInput}
                  onChange={(e) => setNewSumberInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAppendSumberDana();
                    }
                  }}
                  placeholder="Tambah sumber lain..."
                  className="h-7 w-36 px-2 text-[11px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={handleAppendSumberDana}
                  className="h-7 px-2.5 inline-flex items-center gap-1 rounded-lg text-[11px] font-semibold bg-amber-700 hover:bg-amber-800 text-white cursor-pointer"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>Tambah</span>
                </button>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="renja-output-input"
              className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
            >
              Output Sub Kegiatan
            </label>
            <input
              id="renja-output-input"
              type="text"
              value={outputSubkegiatan}
              onChange={(e) => setOutputSubkegiatan(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <div>
              <label
                htmlFor="renja-tipe-indikator-select"
                className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
              >
                Tipe Indikator (Renaksi)
              </label>
              <select
                id="renja-tipe-indikator-select"
                value={tipeIndikatorVal}
                onChange={(e) =>
                  setTipeIndikatorVal(e.target.value as RenaksiTipeIndikator)
                }
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-semibold"
              >
                <option value="akumulatif">Akumulatif</option>
                <option value="data_terakhir">Data Terakhir</option>
                <option value="angka_terbanyak">Angka Terbanyak</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="renja-formula-select"
                className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
              >
                Formula Realisasi Capaian
              </label>
              <select
                id="renja-formula-select"
                value={formulaVal}
                onChange={(e) =>
                  setFormulaVal(e.target.value as RealisasiFormulaType)
                }
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-semibold"
              >
                <option value="nilai_tunggal">Nilai Tunggal</option>
                <option value="rata_rata_capaian">Rata-Rata Capaian</option>
                <option value="rasio_persentase">Rasio Persentase</option>
                <option value="khusus_keselarasan">Formula Program Keselarasan</option>
                <option value="khusus_adm_keuangan">Formula Administrasi Keuangan</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <label
                htmlFor="renja-detail-formula-input"
                className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
              >
                Detail Formula Capaian
              </label>
              <textarea
                id="renja-detail-formula-input"
                rows={2}
                value={detailFormulaVal}
                onChange={(e) => setDetailFormulaVal(e.target.value)}
                placeholder="Penjelasan teknis perhitungan capaian indikator yang akan tampil di Realisasi..."
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="renja-tipe-capaian-input"
                  className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
                >
                  Tipe Capaian (Dokumen PK)
                </label>
                <select
                  id="renja-tipe-capaian-input"
                  value={tipeCapaianVal}
                  onChange={(e) => setTipeCapaianVal(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-semibold"
                >
                  <option value="Semakin Tinggi Semakin Baik">
                    Semakin Tinggi Semakin Baik
                  </option>
                  <option value="Semakin Rendah Semakin Baik">
                    Semakin Rendah Semakin Baik
                  </option>
                  <option value="Sesuai Target">Sesuai Target</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="renja-sumber-data-input"
                  className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
                >
                  Sumber Data (Dokumen PK)
                </label>
                <input
                  id="renja-sumber-data-input"
                  type="text"
                  list="renja-sumber-data-suggestions"
                  value={sumberDataVal}
                  onChange={(e) => setSumberDataVal(e.target.value)}
                  placeholder="Contoh: BKPSDM"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                />
                <datalist id="renja-sumber-data-suggestions">
                  <option value="BKPSDM" />
                  <option value="Badan Kepegawaian Negara" />
                  <option value="Bagian Organisasi Setda" />
                  <option value="Inspektorat Daerah" />
                </datalist>
              </div>
            </div>

            {formulaVal === 'rasio_persentase' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <div>
                  <label
                    htmlFor="renja-pembilang-input"
                    className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
                  >
                    Label Pembilang (Rasio)
                  </label>
                  <input
                    id="renja-pembilang-input"
                    type="text"
                    value={pembilangVal}
                    onChange={(e) => setPembilangVal(e.target.value)}
                    placeholder="Contoh: Jumlah ASN yang memenuhi syarat"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="renja-penyebut-input"
                    className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
                  >
                    Label Penyebut (Rasio)
                  </label>
                  <input
                    id="renja-penyebut-input"
                    type="text"
                    value={penyebutVal}
                    onChange={(e) => setPenyebutVal(e.target.value)}
                    placeholder="Contoh: Jumlah seluruh ASN"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="renja-catatan-input"
              className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
            >
              Catatan (Opsional)
            </label>
            <textarea
              id="renja-catatan-input"
              rows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Catatan pelaksanaan atau alasan pergeseran..."
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            />
          </div>
        </form>
      )}

      {/* Footer */}
      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2 text-xs shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-9 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700"
        >
          {isDetailMode ? 'Tutup' : 'Batal'}
        </button>
        {!isDetailMode && isEditable && (
          <button
            type="submit"
            form="renja-record-form"
            className="min-h-9 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simpan</span>
          </button>
        )}
      </div>
    </ModalPortal>
  );
};
