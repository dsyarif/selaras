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
} from 'lucide-react';
import {
  RealisasiFormulaType,
  RenaksiTipeIndikator,
  RenjaIndikatorMetaRecord,
  RenjaTahapanType,
  RenstraKegiatan,
  RenstraProgram,
  RenstraSasaran,
  RenstraTujuan,
} from '../types/renstra';
import { MasterBidang, MasterPegawai } from '../types/master';
import {
  getDefaultDetailFormulaInfo,
  makeRenjaMetaKey,
} from '../utils/renjaData';
import { ModalPortal } from './ModalPortal';

interface SharedMetaModalProps {
  tahapan: RenjaTahapanType;
  selectedYear: number;
  metaMap: Record<string, RenjaIndikatorMetaRecord>;
  penetapanMetaMap?: Record<string, RenjaIndikatorMetaRecord>;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  isEditable: boolean;
  initialViewMode?: 'detail' | 'edit';
  onSaveMetaBatch: (
    tahapan: RenjaTahapanType,
    records: RenjaIndikatorMetaRecord[]
  ) => void;
  onClose: () => void;
}

interface EditRenjaTujuanProps extends SharedMetaModalProps {
  mode: 'tujuan';
  tujuan: RenstraTujuan;
}

interface EditRenjaSasaranProps extends SharedMetaModalProps {
  mode: 'sasaran';
  sasaran: RenstraSasaran;
}

interface EditRenjaProgramProps extends SharedMetaModalProps {
  mode: 'program';
  program: RenstraProgram;
}

interface EditRenjaKegiatanProps extends SharedMetaModalProps {
  mode: 'kegiatan';
  kegiatan: RenstraKegiatan;
}

function computeMetaTargetDiff(
  cur: number | string,
  ref: number | string
): number | null {
  const nCur = Number(cur);
  const nRef = Number(ref);
  if (
    !isNaN(nCur) &&
    !isNaN(nRef) &&
    String(cur).trim() !== '' &&
    String(ref).trim() !== ''
  ) {
    return Math.round((nCur - nRef + Number.EPSILON) * 100) / 100;
  }
  return null;
}

type RenjaIndikatorParentModalProps =
  | EditRenjaTujuanProps
  | EditRenjaSasaranProps
  | EditRenjaProgramProps
  | EditRenjaKegiatanProps;

export const RenjaIndikatorParentModal: React.FC<RenjaIndikatorParentModalProps> = (
  props
) => {
  if (props.mode === 'tujuan') {
    return (
      <RenjaIndikatorListMetaEditor
        {...props}
        metaLevel="indikator_tujuan"
        kode={props.tujuan.kode}
        nama={props.tujuan.nama}
        subSectionTitle="Deskripsi Tujuan"
        subSectionText={props.tujuan.deskripsi || 'Tujuan Strategis Perangkat Daerah'}
        indikatorBadgePrefix="Indikator Tujuan"
        indikators={props.tujuan.indikatorList}
      />
    );
  }
  if (props.mode === 'sasaran') {
    return (
      <RenjaIndikatorListMetaEditor
        {...props}
        metaLevel="indikator_sasaran"
        kode={props.sasaran.kode}
        nama={props.sasaran.nama}
        subSectionTitle="Indikator Tujuan Induk"
        subSectionText={props.sasaran.parentIndikatorTujuanNama || props.sasaran.parentTujuanKode}
        indikatorBadgePrefix="Indikator Sasaran / IKU"
        indikators={props.sasaran.indikatorList}
      />
    );
  }
  if (props.mode === 'program') {
    return (
      <RenjaIndikatorListMetaEditor
        {...props}
        metaLevel="indikator_program"
        kode={props.program.kode}
        nama={props.program.nama}
        subSectionTitle="Outcome Program"
        subSectionText={props.program.outcome}
        indikatorBadgePrefix="Indikator Program"
        indikators={props.program.indikatorList}
      />
    );
  }
  return <RenjaKegiatanMetaEditor {...props} />;
};

interface IndikatorListMetaEditorProps extends SharedMetaModalProps {
  metaLevel: 'indikator_tujuan' | 'indikator_sasaran' | 'indikator_program';
  kode: string;
  nama: string;
  subSectionTitle: string;
  subSectionText: string;
  indikatorBadgePrefix: string;
  indikators: Array<{
    id: string;
    nama: string;
    satuan: string;
    targets: Record<number, number | string>;
    isIKU?: boolean;
  }>;
}

const RenjaIndikatorListMetaEditor: React.FC<IndikatorListMetaEditorProps> = ({
  metaLevel,
  kode,
  nama,
  subSectionTitle,
  subSectionText,
  indikatorBadgePrefix,
  indikators,
  tahapan,
  selectedYear,
  metaMap,
  penetapanMetaMap = {},
  bidangList,
  pegawaiList,
  isEditable,
  initialViewMode,
  onSaveMetaBatch,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<'detail' | 'edit'>(
    !isEditable ? 'detail' : initialViewMode || 'edit'
  );
  const [drafts, setDrafts] = useState<Record<string, RenjaIndikatorMetaRecord>>(() => {
    const map: Record<string, RenjaIndikatorMetaRecord> = {};
    indikators.forEach((ind) => {
      const key = makeRenjaMetaKey(selectedYear, metaLevel, ind.id);
      const existing = metaMap[key];
      const resolvedFormula = existing?.formula || 'nilai_tunggal';
      const defInfo = getDefaultDetailFormulaInfo(
        metaLevel,
        ind.id,
        ind.nama,
        resolvedFormula
      );
      map[ind.id] = existing
        ? {
            ...existing,
            satuan: existing.satuan || ind.satuan,
            tipeIndikator: existing.tipeIndikator || 'akumulatif',
            formula: resolvedFormula,
            detailFormula: existing.detailFormula ?? defInfo.detailFormula,
            tipeCapaian:
              existing.tipeCapaian || 'Semakin Tinggi Semakin Baik',
            sumberData: existing.sumberData || 'BKPSDM',
            rasioLabelPembilang:
              existing.rasioLabelPembilang ?? defInfo.pembilang,
            rasioLabelPenyebut: existing.rasioLabelPenyebut ?? defInfo.penyebut,
            pengampuNips: [...(existing.pengampuNips || [])],
          }
        : {
            key,
            year: selectedYear,
            level: metaLevel,
            refId: ind.id,
            target: 0,
            satuan: ind.satuan,
            bidangId: '',
            pengampuNips: [],
            tipeIndikator: 'akumulatif',
            formula: 'nilai_tunggal',
            detailFormula: defInfo.detailFormula,
            tipeCapaian: 'Semakin Tinggi Semakin Baik',
            sumberData: 'BKPSDM',
            rasioLabelPembilang: defInfo.pembilang,
            rasioLabelPenyebut: defInfo.penyebut,
          };
    });
    return map;
  });

  const handleTargetChange = (indId: string, val: string) => {
    const normalized = val.replace(/,/g, '.');
    setDrafts((prev) => ({
      ...prev,
      [indId]: {
        ...prev[indId],
        target: normalized,
      },
    }));
  };

  const handleSatuanChange = (indId: string, val: string) => {
    setDrafts((prev) => ({
      ...prev,
      [indId]: {
        ...prev[indId],
        satuan: val,
      },
    }));
  };

  const handleTipeIndikatorChange = (
    indId: string,
    val: RenaksiTipeIndikator
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [indId]: {
        ...prev[indId],
        tipeIndikator: val,
      },
    }));
  };

  const handleFormulaChange = (indId: string, val: RealisasiFormulaType) => {
    setDrafts((prev) => ({
      ...prev,
      [indId]: {
        ...prev[indId],
        formula: val,
      },
    }));
  };

  const handleDetailFormulaFieldChange = (
    indId: string,
    field:
      | 'detailFormula'
      | 'tipeCapaian'
      | 'sumberData'
      | 'rasioLabelPembilang'
      | 'rasioLabelPenyebut',
    val: string
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [indId]: {
        ...prev[indId],
        [field]: val,
      },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditable) return;
    const saved = Object.values(drafts).map((item) => {
      const cleanStr = String(item.target ?? '').trim().replace(/,/g, '.');
      const parsedTarget =
        cleanStr === ''
          ? ''
          : isNaN(Number(cleanStr))
          ? cleanStr
          : Number(cleanStr);
      return {
        ...item,
        target: parsedTarget,
        isActive:
          Number(parsedTarget) > 0 ? true : item.isActive ?? true,
      };
    });
    onSaveMetaBatch(tahapan, saved);
    onClose();
  };

  const isDetailMode = !isEditable || viewMode === 'detail';

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass={isDetailMode ? 'max-w-2xl' : 'max-w-3xl'}
      ariaLabelledBy="renja-program-meta-title"
    >
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="text-xs font-mono text-amber-300 font-bold">
            {kode} · RENJA {tahapan.toUpperCase()} {selectedYear}
          </div>
          <h2 id="renja-program-meta-title" className="text-base font-bold text-zinc-100 truncate mt-0.5">
            {nama}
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
            aria-label="Tutup dialog"
            className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {isDetailMode ? (
        <div className="flex-1 overflow-y-auto p-5 space-y-3 text-xs">
          <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
            <span className="text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 block">
              {subSectionTitle}
            </span>
            <div className="font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
              {subSectionText}
            </div>
          </div>

          {indikators.map((ind, idx) => {
            const cur = drafts[ind.id];
            const penKey = makeRenjaMetaKey(selectedYear, metaLevel, ind.id);
            const penTarget = penetapanMetaMap[penKey]?.target ?? 0;
            const refLabel = tahapan === 'Perubahan' ? 'Penetapan' : 'Renstra';
            const refTarget =
              tahapan === 'Perubahan' ? penTarget : ind.targets[selectedYear] ?? 0;
            const satuanLabel = cur?.satuan || ind.satuan;
            const diffTarget = computeMetaTargetDiff(cur?.target ?? 0, refTarget);
            const bObj = bidangList.find((b) => b.id === cur?.bidangId);
            const pObjs = (cur?.pengampuNips || [])
              .map((nip) => pegawaiList.find((p) => p.nip === nip))
              .filter((p): p is MasterPegawai => Boolean(p));

            return (
              <div
                key={ind.id}
                className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-mono font-bold uppercase text-amber-700 dark:text-amber-400">
                      {ind.isIKU ? 'IKU Renstra' : indikatorBadgePrefix} #{idx + 1}
                    </span>
                    <div className="font-bold text-sm text-zinc-900 dark:text-zinc-100 mt-0.5">
                      {ind.nama}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                      Target ({tahapan})
                    </div>
                    <div className="text-sm font-mono font-extrabold text-amber-700 dark:text-amber-400">
                      {cur?.target ?? 0} {satuanLabel}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400 mt-0.5">
                      {refLabel}: {refTarget} {satuanLabel}
                      {diffTarget !== null && diffTarget !== 0 && (
                        <span
                          className={`ml-1.5 font-bold ${
                            diffTarget > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          ({diffTarget > 0 ? `+${diffTarget}` : diffTarget})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-zinc-500 dark:text-zinc-400">Bidang: </span>
                    <strong className="text-zinc-900 dark:text-zinc-100">
                      {bObj ? bObj.singkatan : 'Belum ditentukan'}
                    </strong>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-zinc-500 dark:text-zinc-400">Pengampu:</span>
                    {pObjs.length === 0 ? (
                      <span className="italic text-zinc-400">Belum ditentukan</span>
                    ) : (
                      pObjs.map((peg) => (
                        <span
                          key={peg.id}
                          className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-900 dark:text-amber-300 font-semibold text-[11px]"
                        >
                          {peg.nama}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                {cur?.detailFormula && (
                  <div className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 space-y-1 text-[11px]">
                    <div className="font-mono uppercase text-[10px] text-zinc-600 dark:text-zinc-400">
                      Detail Formula ({(cur.formula || 'nilai_tunggal').replace(/_/g, ' ')})
                    </div>
                    <p className="text-zinc-800 dark:text-zinc-200 leading-relaxed">
                      {cur.detailFormula}
                    </p>
                    {cur.formula === 'rasio_persentase' &&
                      (cur.rasioLabelPembilang || cur.rasioLabelPenyebut) && (
                        <div className="pt-1 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          <div>
                            <span className="text-zinc-600 dark:text-zinc-400">Pembilang: </span>
                            <strong className="text-zinc-900 dark:text-zinc-100">
                              {cur.rasioLabelPembilang || '-'}
                            </strong>
                          </div>
                          <div>
                            <span className="text-zinc-600 dark:text-zinc-400">Penyebut: </span>
                            <strong className="text-zinc-900 dark:text-zinc-100">
                              {cur.rasioLabelPenyebut || '-'}
                            </strong>
                          </div>
                        </div>
                      )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <form
          id="renja-program-meta-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
        >
          <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
            <div className="font-bold text-zinc-900 dark:text-zinc-100">
              {subSectionTitle}: {subSectionText}
            </div>
            <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
              Target, satuan, tipe indikator, dan formula realisasi dapat disesuaikan pada form di bawah. Pegawai pengampu dapat diatur langsung pada tabel.
            </div>
          </div>

          {indikators.map((ind, idx) => {
            const cur = drafts[ind.id];
            if (!cur) return null;

            return (
              <div
                key={ind.id}
                className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3"
              >
                <div className="border-b border-zinc-200 dark:border-zinc-800 pb-2">
                  <span className="text-[10px] font-mono font-bold uppercase text-amber-700 dark:text-amber-400">
                    {ind.isIKU ? 'IKU Renstra' : indikatorBadgePrefix} #{idx + 1} (Acuan Renstra {selectedYear}: {ind.targets[selectedYear] ?? 0} {ind.satuan})
                  </span>
                  <div className="font-bold text-sm text-zinc-900 dark:text-zinc-100 mt-0.5">
                    {ind.nama}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                      Target Kinerja {tahapan}
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Desimal pakai titik, mis. 99.48"
                      value={String(cur.target ?? '').replace(/,/g, '.')}
                      onChange={(e) => handleTargetChange(ind.id, e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono font-bold text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                      Satuan
                    </label>
                    <input
                      type="text"
                      value={cur.satuan || ind.satuan}
                      onChange={(e) => handleSatuanChange(ind.id, e.target.value)}
                      placeholder="Contoh: Dokumen, %, Nilai"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                  <div>
                    <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                      Tipe Indikator (Renaksi)
                    </label>
                    <select
                      value={cur.tipeIndikator || 'akumulatif'}
                      onChange={(e) =>
                        handleTipeIndikatorChange(
                          ind.id,
                          e.target.value as RenaksiTipeIndikator
                        )
                      }
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-semibold"
                    >
                      <option value="akumulatif">Akumulatif (Jumlah Triwulan)</option>
                      <option value="data_terakhir">Data Terakhir (Realisasi TW Terakhir)</option>
                      <option value="angka_terbanyak">Angka Terbanyak (Nilai Tertinggi)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                      Formula Capaian Realisasi
                    </label>
                    <select
                      value={cur.formula || 'nilai_tunggal'}
                      onChange={(e) =>
                        handleFormulaChange(
                          ind.id,
                          e.target.value as RealisasiFormulaType
                        )
                      }
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-semibold"
                    >
                      <option value="nilai_tunggal">Nilai Tunggal</option>
                      <option value="rata_rata_capaian">Rata-Rata Capaian</option>
                      <option value="rasio_persentase">Rasio Persentase</option>
                      <option value="khusus_keselarasan">Formula Keselarasan Perencanaan & Keuangan</option>
                      <option value="khusus_adm_keuangan">Formula Administrasi Keuangan</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                      Detail Formula Capaian
                    </label>
                    <textarea
                      rows={2}
                      value={cur.detailFormula || ''}
                      onChange={(e) =>
                        handleDetailFormulaFieldChange(
                          ind.id,
                          'detailFormula',
                          e.target.value
                        )
                      }
                      placeholder="Penjelasan teknis perhitungan capaian indikator yang akan tampil di Realisasi..."
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                        Tipe Capaian (Dokumen PK)
                      </label>
                      <select
                        value={cur.tipeCapaian || 'Semakin Tinggi Semakin Baik'}
                        onChange={(e) =>
                          handleDetailFormulaFieldChange(
                            ind.id,
                            'tipeCapaian',
                            e.target.value
                          )
                        }
                        className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-semibold"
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
                      <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                        Sumber Data (Dokumen PK)
                      </label>
                      <input
                        type="text"
                        list="renja-parent-sumber-data-list"
                        value={cur.sumberData || 'BKPSDM'}
                        onChange={(e) =>
                          handleDetailFormulaFieldChange(
                            ind.id,
                            'sumberData',
                            e.target.value
                          )
                        }
                        placeholder="Contoh: BKPSDM / Badan Kepegawaian Negara"
                        className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs"
                      />
                      <datalist id="renja-parent-sumber-data-list">
                        <option value="BKPSDM" />
                        <option value="Badan Kepegawaian Negara" />
                        <option value="Bagian Organisasi Setda" />
                        <option value="Inspektorat Daerah" />
                      </datalist>
                    </div>
                  </div>

                  {cur.formula === 'rasio_persentase' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                      <div>
                        <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                          Label Pembilang (Rasio)
                        </label>
                        <input
                          type="text"
                          value={cur.rasioLabelPembilang || ''}
                          onChange={(e) =>
                            handleDetailFormulaFieldChange(
                              ind.id,
                              'rasioLabelPembilang',
                              e.target.value
                            )
                          }
                          placeholder="Contoh: Jumlah formasi ASN terisi"
                          className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                          Label Penyebut (Rasio)
                        </label>
                        <input
                          type="text"
                          value={cur.rasioLabelPenyebut || ''}
                          onChange={(e) =>
                            handleDetailFormulaFieldChange(
                              ind.id,
                              'rasioLabelPenyebut',
                              e.target.value
                            )
                          }
                          placeholder="Contoh: Jumlah seluruh formasi tersedia"
                          className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </form>
      )}

      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 text-xs shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-9 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-bold"
        >
          {isDetailMode ? 'Tutup' : 'Batal'}
        </button>
        {!isDetailMode && isEditable && (
          <button
            type="submit"
            form="renja-program-meta-form"
            className="min-h-9 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold inline-flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>Simpan</span>
          </button>
        )}
      </div>
    </ModalPortal>
  );
};

const RenjaKegiatanMetaEditor: React.FC<EditRenjaKegiatanProps> = ({
  tahapan,
  selectedYear,
  kegiatan,
  metaMap,
  penetapanMetaMap = {},
  bidangList,
  pegawaiList,
  isEditable,
  initialViewMode,
  onSaveMetaBatch,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<'detail' | 'edit'>(
    !isEditable ? 'detail' : initialViewMode || 'edit'
  );
  const metaKey = makeRenjaMetaKey(selectedYear, 'kegiatan', kegiatan.kode);
  const existing = metaMap[metaKey];
  const penMeta = penetapanMetaMap[metaKey];

  const [targetVal, setTargetVal] = useState<number | string>(
    existing?.target ?? 0
  );
  const [satuanVal, setSatuanVal] = useState<string>(
    existing?.satuan || kegiatan.satuan
  );
  const [tipeIndikatorVal, setTipeIndikatorVal] = useState<RenaksiTipeIndikator>(
    existing?.tipeIndikator || 'akumulatif'
  );
  const [formulaVal, setFormulaVal] = useState<RealisasiFormulaType>(
    existing?.formula || 'nilai_tunggal'
  );
  const defKegDetail = getDefaultDetailFormulaInfo(
    'kegiatan',
    kegiatan.kode,
    kegiatan.indikator,
    existing?.formula || 'nilai_tunggal'
  );
  const [detailFormulaVal, setDetailFormulaVal] = useState<string>(
    existing?.detailFormula ?? defKegDetail.detailFormula ?? ''
  );
  const [tipeCapaianVal, setTipeCapaianVal] = useState<string>(
    existing?.tipeCapaian || 'Semakin Tinggi Semakin Baik'
  );
  const [sumberDataVal, setSumberDataVal] = useState<string>(
    existing?.sumberData || 'BKPSDM'
  );
  const [pembilangVal, setPembilangVal] = useState<string>(
    existing?.rasioLabelPembilang ?? defKegDetail.pembilang ?? ''
  );
  const [penyebutVal, setPenyebutVal] = useState<string>(
    existing?.rasioLabelPenyebut ?? defKegDetail.penyebut ?? ''
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditable) return;
    const cleanTargetStr = String(targetVal).trim().replace(/,/g, '.');
    const parsedTarget =
      cleanTargetStr === ''
        ? ''
        : isNaN(Number(cleanTargetStr))
        ? cleanTargetStr
        : Number(cleanTargetStr);
    onSaveMetaBatch(tahapan, [
      {
        key: metaKey,
        year: selectedYear,
        level: 'kegiatan',
        refId: kegiatan.kode,
        target: parsedTarget,
        satuan: satuanVal.trim() || kegiatan.satuan,
        bidangId: existing?.bidangId || '',
        pengampuNips: existing?.pengampuNips || [],
        tipeIndikator: tipeIndikatorVal,
        formula: formulaVal,
        detailFormula: detailFormulaVal.trim(),
        tipeCapaian: tipeCapaianVal.trim() || 'Semakin Tinggi Semakin Baik',
        sumberData: sumberDataVal.trim() || 'BKPSDM',
        rasioLabelPembilang:
          formulaVal === 'rasio_persentase' ? pembilangVal.trim() : undefined,
        rasioLabelPenyebut:
          formulaVal === 'rasio_persentase' ? penyebutVal.trim() : undefined,
        isActive: Number(parsedTarget) > 0 ? true : existing?.isActive ?? true,
      },
    ]);
    onClose();
  };

  const isDetailMode = !isEditable || viewMode === 'detail';
  const refLabel = tahapan === 'Perubahan' ? 'Penetapan' : 'Renstra';
  const refTarget =
    tahapan === 'Perubahan'
      ? penMeta?.target ?? 0
      : kegiatan.targets[selectedYear] ?? 0;
  const diffTarget = computeMetaTargetDiff(targetVal, refTarget);
  const bObj = bidangList.find((b) => b.id === existing?.bidangId);
  const pObjs = (existing?.pengampuNips || [])
    .map((nip: string) => pegawaiList.find((p) => p.nip === nip))
    .filter((p): p is MasterPegawai => Boolean(p));

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass={isDetailMode ? 'max-w-xl' : 'max-w-2xl'}
      ariaLabelledBy="renja-kegiatan-meta-title"
    >
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="text-xs font-mono text-amber-300 font-bold">
            {kegiatan.kode} · RENJA {tahapan.toUpperCase()} {selectedYear}
          </div>
          <h2 id="renja-kegiatan-meta-title" className="text-base font-bold text-zinc-100 truncate mt-0.5">
            {kegiatan.nama}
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
            aria-label="Tutup dialog"
            className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {isDetailMode ? (
        <div className="flex-1 overflow-y-auto p-5 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="text-[10px] font-mono uppercase text-zinc-500">
                Indikator Kegiatan
              </div>
              <div className="font-bold text-zinc-900 dark:text-zinc-100 mt-1">
                {kegiatan.indikator}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950">
              <div className="text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                Target Kegiatan ({tahapan})
              </div>
              <div className="text-base font-mono font-extrabold text-amber-700 dark:text-amber-400 mt-1">
                {targetVal} {satuanVal || kegiatan.satuan}
              </div>
              <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 mt-0.5">
                {refLabel}: {refTarget} {satuanVal || kegiatan.satuan}
                {diffTarget !== null && diffTarget !== 0 && (
                  <span
                    className={`ml-1.5 font-bold ${
                      diffTarget > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    ({diffTarget > 0 ? `+${diffTarget}` : diffTarget})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase text-zinc-500">
                Bidang Pengampu
              </span>
              <span className="font-bold text-zinc-900 dark:text-zinc-100">
                {bObj ? `${bObj.nama} (${bObj.singkatan})` : 'Belum ditentukan'}
              </span>
            </div>

            <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800">
              <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1.5">
                Pegawai Pengampu Indikator ({pObjs.length})
              </div>
              {pObjs.length === 0 ? (
                <div className="italic text-zinc-400">
                  Belum ada pegawai pengampu yang ditetapkan.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {pObjs.map((peg) => (
                    <span
                      key={peg.id}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-900 dark:text-amber-300 border border-amber-500/30 font-semibold text-[11px]"
                    >
                      {peg.nama}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {detailFormulaVal && (
            <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 space-y-1.5">
              <div className="text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                Detail Formula Capaian ({formulaVal.replace(/_/g, ' ')})
              </div>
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
        </div>
      ) : (
        <form
          id="renja-kegiatan-meta-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
        >
          <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
            <div className="text-zinc-600 dark:text-zinc-400">
              Indikator Kegiatan: <strong className="text-zinc-900 dark:text-zinc-100">{kegiatan.indikator}</strong> (Acuan Renstra {selectedYear}:{' '}
              {kegiatan.targets[selectedYear] ?? 0} {kegiatan.satuan})
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Target Kinerja Kegiatan {tahapan}
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Desimal pakai titik, mis. 99.48"
                value={String(targetVal ?? '').replace(/,/g, '.')}
                onChange={(e) => setTargetVal(e.target.value.replace(/,/g, '.'))}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono font-bold text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Satuan
              </label>
              <input
                type="text"
                value={satuanVal}
                onChange={(e) => setSatuanVal(e.target.value)}
                placeholder="Contoh: Dokumen, %, Nilai"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Tipe Indikator (Renaksi)
              </label>
              <select
                value={tipeIndikatorVal}
                onChange={(e) =>
                  setTipeIndikatorVal(e.target.value as RenaksiTipeIndikator)
                }
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-semibold"
              >
                <option value="akumulatif">Akumulatif (Jumlah Triwulan)</option>
                <option value="data_terakhir">Data Terakhir (Realisasi TW Terakhir)</option>
                <option value="angka_terbanyak">Angka Terbanyak (Nilai Tertinggi)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Formula Capaian Realisasi
              </label>
              <select
                value={formulaVal}
                onChange={(e) =>
                  setFormulaVal(e.target.value as RealisasiFormulaType)
                }
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-semibold"
              >
                <option value="nilai_tunggal">Nilai Tunggal</option>
                <option value="rata_rata_capaian">Rata-Rata Capaian</option>
                <option value="rasio_persentase">Rasio Persentase</option>
                <option value="khusus_keselarasan">Formula Keselarasan Perencanaan & Keuangan</option>
                <option value="khusus_adm_keuangan">Formula Administrasi Keuangan</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Detail Formula Capaian
              </label>
              <textarea
                rows={2}
                value={detailFormulaVal}
                onChange={(e) => setDetailFormulaVal(e.target.value)}
                placeholder="Penjelasan teknis perhitungan capaian indikator yang akan tampil di Realisasi..."
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Tipe Capaian (Dokumen PK)
                </label>
                <select
                  value={tipeCapaianVal}
                  onChange={(e) => setTipeCapaianVal(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-semibold"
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
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Sumber Data (Dokumen PK)
                </label>
                <input
                  type="text"
                  list="renja-keg-sumber-data-list"
                  value={sumberDataVal}
                  onChange={(e) => setSumberDataVal(e.target.value)}
                  placeholder="Contoh: BKPSDM"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs"
                />
                <datalist id="renja-keg-sumber-data-list">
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
                  <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                    Label Pembilang (Rasio)
                  </label>
                  <input
                    type="text"
                    value={pembilangVal}
                    onChange={(e) => setPembilangVal(e.target.value)}
                    placeholder="Contoh: Jumlah data ASN yang tersedia"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                    Label Penyebut (Rasio)
                  </label>
                  <input
                    type="text"
                    value={penyebutVal}
                    onChange={(e) => setPenyebutVal(e.target.value)}
                    placeholder="Contoh: Jumlah seluruh data ASN"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        </form>
      )}

      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 text-xs shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-9 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-bold"
        >
          {isDetailMode ? 'Tutup' : 'Batal'}
        </button>
        {!isDetailMode && isEditable && (
          <button
            type="submit"
            form="renja-kegiatan-meta-form"
            className="min-h-9 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold inline-flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>Simpan</span>
          </button>
        )}
      </div>
    </ModalPortal>
  );
};
