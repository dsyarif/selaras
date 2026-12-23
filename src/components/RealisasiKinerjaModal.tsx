/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  X,
  Save,
  Edit3,
  Eye,
  Plus,
  Trash2,
  RotateCcw,
  Calculator,
  CheckCircle2,
  Info,
  Lock,
  Clock,
} from 'lucide-react';
import {
  RealisasiFormulaType,
  RealisasiKhususKomponenConfig,
  RealisasiKinerjaRecord,
  RealisasiKomponenManualItem,
  RealisasiRasioPeriodInput,
  RenaksiTipeIndikator,
  RenjaTahapanType,
} from '../types/renstra';
import {
  TIPE_INDIKATOR_LABELS,
  calculateSdTriwulan,
} from '../utils/renaksiData';
import {
  ComputedRealisasiRow,
  FORMULA_LABELS,
  buildDefaultKhususKomponen,
  computeMetricsFromRecord,
  inferDefaultTipeIndikator,
} from '../utils/realisasiData';
import { formatRupiah } from '../utils/cascadingRenstraData';
import { formatAuditStamp } from '../utils/auditTrail';
import { ModalPortal } from './ModalPortal';

const formatNumberId = (val: number, decimals = 2): string =>
  val.toLocaleString('id-ID', { maximumFractionDigits: decimals });

interface RealisasiKinerjaModalProps {
  tahapan: RenjaTahapanType;
  selectedYear: number;
  row: ComputedRealisasiRow;
  byNodeKey: Map<string, ComputedRealisasiRow>;
  isEditable: boolean;
  twAktif?: [boolean, boolean, boolean, boolean];
  initialViewMode?: 'detail' | 'edit';
  onSave: (tahapan: RenjaTahapanType, record: RealisasiKinerjaRecord) => void;
  onClose: () => void;
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const normalized = trimmed.replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatNumDisplay(val: number | null | undefined, suffix = ''): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '-';
  return `${val}${suffix}`;
}

export const RealisasiKinerjaModal: React.FC<RealisasiKinerjaModalProps> = ({
  tahapan,
  selectedYear,
  row,
  byNodeKey,
  isEditable,
  twAktif = [true, true, true, true],
  initialViewMode,
  onSave,
  onClose,
}) => {
  const hasAnyTwActive = twAktif.some(Boolean);
  const effectiveEditable = isEditable && hasAnyTwActive;
  const [viewMode, setViewMode] = useState<'detail' | 'edit'>(
    !effectiveEditable ? 'detail' : initialViewMode || 'edit'
  );

  const existing = row.existingRecord;

  const [formula, setFormula] = useState<RealisasiFormulaType>(row.formula);
  const [tipeOverride, setTipeOverride] = useState<RenaksiTipeIndikator | ''>(
    existing?.tipeIndikatorOverride || ''
  );

  // Formula 1: Nilai Tunggal (string inputs agar user bisa menghapus/kosongkan atau isi desimal)
  const [tunggalInputs, setTunggalInputs] = useState<[string, string, string, string]>(() => {
    const arr = existing?.nilaiTunggalTw || [null, null, null, null];
    return [
      arr[0] !== null && arr[0] !== undefined ? String(arr[0]) : '',
      arr[1] !== null && arr[1] !== undefined ? String(arr[1]) : '',
      arr[2] !== null && arr[2] !== undefined ? String(arr[2]) : '',
      arr[3] !== null && arr[3] !== undefined ? String(arr[3]) : '',
    ];
  });

  // Formula 2: Rata-rata Capaian
  const [rataSource, setRataSource] = useState<'otomatis_turunan' | 'komponen_manual'>(
    existing?.rataRataSource ||
      (row.childRefs.length > 0 ? 'otomatis_turunan' : 'komponen_manual')
  );
  const [rataCap100, setRataCap100] = useState<boolean>(
    existing?.rataRataCap100 ?? false
  );
  const [rataIgnoreZero, setRataIgnoreZero] = useState<boolean>(
    existing?.rataRataIgnoreZeroTarget ?? true
  );
  const [rataKomponen, setRataKomponen] = useState<RealisasiKomponenManualItem[]>(() =>
    existing?.rataRataKomponen && existing.rataRataKomponen.length > 0
      ? existing.rataRataKomponen
      : [
          {
            id: `komp-${Date.now()}`,
            nama: row.indikator || 'Komponen 1',
            satuan: row.satuan || 'Persen',
            targetTw: [...row.targetTw],
            realTw: [null, null, null, null],
          },
        ]
  );

  // Formula 3: Rasio Persentase
  const [rasioLabelPembilang, setRasioLabelPembilang] = useState<string>(
    existing?.rasioLabelPembilang ||
      row.defaultRasioPembilang ||
      'Jumlah Realisasi / Terpenuhi'
  );
  const [rasioLabelPenyebut, setRasioLabelPenyebut] = useState<string>(
    existing?.rasioLabelPenyebut ||
      row.defaultRasioPenyebut ||
      'Total Sasaran / Kebutuhan'
  );
  const [rasioPengali, setRasioPengali] = useState<string>(
    String(existing?.rasioPengali ?? 100)
  );
  const [rasioModeSdTw, setRasioModeSdTw] = useState<
    'mengikuti_tipe_renaksi' | 'kumulatif_pembilang_penyebut'
  >(existing?.rasioModeSdTw || 'mengikuti_tipe_renaksi');
  const [rasioInputs, setRasioInputs] = useState<
    { pembilang: string; penyebut: string }[]
  >(() => {
    const arr = existing?.rasioTw || [
      { pembilang: null, penyebut: null },
      { pembilang: null, penyebut: null },
      { pembilang: null, penyebut: null },
      { pembilang: null, penyebut: null },
    ];
    return [0, 1, 2, 3].map((idx) => ({
      pembilang:
        arr[idx]?.pembilang !== null && arr[idx]?.pembilang !== undefined
          ? String(arr[idx].pembilang)
          : '',
      penyebut:
        arr[idx]?.penyebut !== null && arr[idx]?.penyebut !== undefined
          ? String(arr[idx].penyebut)
          : '',
    }));
  });

  // Formula 4: Formula Khusus
  const [khususCap100, setKhususCap100] = useState<boolean>(
    existing?.khususCap100 ?? false
  );
  const [khususIgnoreZero, setKhususIgnoreZero] = useState<boolean>(
    existing?.khususIgnoreZeroTarget ?? true
  );
  const [khususKomponen, setKhususKomponen] = useState<RealisasiKhususKomponenConfig[]>(
    () => {
      if (existing?.khususKomponen && existing.khususKomponen.length > 0) {
        return existing.khususKomponen;
      }
      if (row.formula === 'khusus_keselarasan' || row.formula === 'khusus_adm_keuangan') {
        return buildDefaultKhususKomponen(row.formula);
      }
      return buildDefaultKhususKomponen('khusus_keselarasan');
    }
  );

  const [catatan, setCatatan] = useState<string>(existing?.catatan || '');

  type DpaTwStr = {
    dpaTahunN: string;
    sesuaiTahunN: string;
    dpaTahunN1: string;
    sesuaiTahunN1: string;
  };
  const toOptStr = (v: number | null | undefined) =>
    v !== null && v !== undefined ? String(v) : '';
  const [dpaTwInputs, setDpaTwInputs] = useState<
    [DpaTwStr, DpaTwStr, DpaTwStr, DpaTwStr]
  >(() =>
    ([0, 1, 2, 3] as const).map((q) => {
      const tw = existing?.keselarasanDpaTw?.[q];
      const legacy = existing?.keselarasanDpaConfig;
      return {
        dpaTahunN: toOptStr(tw?.dpaTahunN ?? legacy?.dpaTahunN),
        sesuaiTahunN: toOptStr(tw?.sesuaiRenstraTahunN ?? legacy?.sesuaiRenstraTahunN),
        dpaTahunN1: toOptStr(tw?.dpaTahunN1 ?? legacy?.dpaTahunN1),
        sesuaiTahunN1: toOptStr(
          tw?.sesuaiRenstraTahunN1 ?? legacy?.sesuaiRenstraTahunN1
        ),
      };
    }) as [DpaTwStr, DpaTwStr, DpaTwStr, DpaTwStr]
  );

  const handleSelectFormula = (nextFormula: RealisasiFormulaType) => {
    setFormula(nextFormula);
    if (
      (nextFormula === 'khusus_keselarasan' ||
        nextFormula === 'khusus_adm_keuangan') &&
      (!existing?.khususKomponen ||
        existing.khususKomponen.length === 0 ||
        existing.formula !== nextFormula)
    ) {
      setKhususKomponen(buildDefaultKhususKomponen(nextFormula));
    }
  };

  const buildDraftRecord = (): RealisasiKinerjaRecord => {
    const rasioTwParsed: RealisasiRasioPeriodInput[] = rasioInputs.map((item) => ({
      pembilang: parseOptionalNumber(item.pembilang),
      penyebut: parseOptionalNumber(item.penyebut),
    }));

    return {
      key: row.key,
      year: selectedYear,
      level: row.level,
      refId: row.refId,
      formula,
      tipeIndikatorOverride: tipeOverride || undefined,
      nilaiTunggalTw: [
        parseOptionalNumber(tunggalInputs[0]),
        parseOptionalNumber(tunggalInputs[1]),
        parseOptionalNumber(tunggalInputs[2]),
        parseOptionalNumber(tunggalInputs[3]),
      ],
      rataRataSource: rataSource,
      rataRataCap100: rataCap100,
      rataRataIgnoreZeroTarget: rataIgnoreZero,
      rataRataKomponen: rataKomponen,
      rasioLabelPembilang: rasioLabelPembilang.trim() || 'Pembilang',
      rasioLabelPenyebut: rasioLabelPenyebut.trim() || 'Penyebut',
      rasioPengali: Number(rasioPengali) || 100,
      rasioModeSdTw,
      rasioTw: rasioTwParsed,
      khususCap100,
      khususIgnoreZeroTarget: khususIgnoreZero,
      khususKomponen,
      keselarasanDpaTw: dpaTwInputs.map((item) => ({
        dpaTahunN: parseOptionalNumber(item.dpaTahunN),
        sesuaiRenstraTahunN: parseOptionalNumber(item.sesuaiTahunN),
        dpaTahunN1: parseOptionalNumber(item.dpaTahunN1),
        sesuaiRenstraTahunN1: parseOptionalNumber(item.sesuaiTahunN1),
      })) as RealisasiKinerjaRecord['keselarasanDpaTw'],
      catatan: catatan.trim(),
    };
  };

  const previewRecord = buildDraftRecord();
  const baseTipe = row.hasRenaksi
    ? row.tipeIndikator
    : inferDefaultTipeIndikator(row.satuan, row.level, row.refId);

  const liveMetrics = useMemo(
    () =>
      computeMetricsFromRecord({
        level: row.level,
        refId: row.refId,
        indikatorNama: row.indikator,
        targetTahunan: row.targetTahunan,
        targetTw: row.targetTw,
        baseTipeIndikator: baseTipe,
        childRefs: row.childRefs,
        record: previewRecord,
        byNodeKey,
        keselarasanContext: row.keselarasanContext,
      }),
    [
      row,
      baseTipe,
      byNodeKey,
      formula,
      tipeOverride,
      tunggalInputs,
      rataSource,
      rataCap100,
      rataIgnoreZero,
      rataKomponen,
      rasioLabelPembilang,
      rasioLabelPenyebut,
      rasioPengali,
      rasioModeSdTw,
      rasioInputs,
      khususCap100,
      khususIgnoreZero,
      khususKomponen,
      dpaTwInputs,
    ]
  );

  // Target s.d. TW selalu sesuai tipe indikator aktif
  const activeTipe = tipeOverride || baseTipe;
  const sdTargetPreview = calculateSdTriwulan(
    activeTipe,
    row.targetTw[0],
    row.targetTw[1],
    row.targetTw[2],
    row.targetTw[3]
  );

  const isDetailMode = !effectiveEditable || viewMode === 'detail';
  const isSpecialFormula =
    formula === 'khusus_keselarasan' || formula === 'khusus_adm_keuangan';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveEditable) return;
    onSave(tahapan, buildDraftRecord());
    onClose();
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      ariaLabelledBy="realisasi-modal-title"
    >
      {/* Modal Header */}
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="text-xs font-mono text-amber-300 font-bold truncate">
            {row.kode} · REALISASI KINERJA {tahapan.toUpperCase()} {selectedYear}
          </div>
          <h2
            id="realisasi-modal-title"
            className="text-base font-bold text-zinc-100 truncate mt-0.5"
          >
            {row.nama}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {effectiveEditable && (
            <button
              type="button"
              onClick={() => setViewMode(isDetailMode ? 'edit' : 'detail')}
              className="min-h-8 px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 border border-zinc-700"
            >
              {isDetailMode ? (
                <>
                  <Edit3 className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>Ubah / Input</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>Ringkasan</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog realisasi"
            className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Modal Body */}
      <form
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-5 space-y-5 text-xs bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
      >
        {/* Info Indikator & Capaian Tahunan Ringkas */}
        <div className="p-4 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
              Indikator Kinerja ({row.satuan})
            </div>
            <div className="font-bold text-sm text-zinc-900 dark:text-zinc-100">
              {row.indikator}
            </div>
            {row.detailFormula && (
              <div className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug">
                <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                  Detail Formula:
                </span>{' '}
                {row.detailFormula}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-[11px] text-zinc-600 dark:text-zinc-400">
              <span>
                Target Tahunan:{' '}
                <strong className="font-mono text-zinc-900 dark:text-zinc-100">
                  {row.targetTahunan} {row.satuan}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Tipe:{' '}
                <strong className="text-amber-700 dark:text-amber-400">
                  {TIPE_INDIKATOR_LABELS[liveMetrics.tipeIndikator]}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Pagu: <strong className="font-mono">{formatRupiah(row.paguTahunan)}</strong>
              </span>
            </div>
            {formatAuditStamp(row.updatedAt, row.updatedBy) && (
              <div className="inline-flex items-center gap-1 pt-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{formatAuditStamp(row.updatedAt, row.updatedBy)}</span>
              </div>
            )}
          </div>

          <div className="shrink-0 px-4 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-right">
            <div className="text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
              Capaian Tahunan
            </div>
            <div
              className={`text-xl font-extrabold font-mono mt-0.5 ${
                liveMetrics.capTahunan === null
                  ? 'text-zinc-500 dark:text-zinc-400'
                  : liveMetrics.capTahunan >= 100
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : liveMetrics.capTahunan >= 70
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {liveMetrics.capTahunan !== null ? `${liveMetrics.capTahunan}%` : '-'}
            </div>
            <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
              Realisasi: {formatNumDisplay(liveMetrics.realTahunan)} / {row.targetTahunan}
            </div>
          </div>
        </div>

        {/* MODE EDIT: PILIH FORMULA & INPUT */}
        {!isDetailMode && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="font-bold text-xs text-zinc-800 dark:text-zinc-200">
                1. Pilih Formula Pengambilan Nilai Realisasi
              </div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="realisasi-tipe-override"
                  className="text-[11px] text-zinc-600 dark:text-zinc-400"
                >
                  Tipe Akumulasi s.d. TW:
                </label>
                <select
                  id="realisasi-tipe-override"
                  value={tipeOverride}
                  onChange={(e) =>
                    setTipeOverride(e.target.value as RenaksiTipeIndikator | '')
                  }
                  className="min-h-8 px-2.5 py-1 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                >
                  <option value="">
                    Ikuti Renaksi ({TIPE_INDIKATOR_LABELS[baseTipe]})
                  </option>
                  <option value="akumulatif">Akumulatif</option>
                  <option value="data_terakhir">Data Terakhir</option>
                  <option value="angka_terbanyak">Angka Terbanyak</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {(
                [
                  {
                    id: 'nilai_tunggal' as RealisasiFormulaType,
                    title: 'Nilai Tunggal',
                    desc: 'Input angka realisasi langsung per TW',
                  },
                  {
                    id: 'rata_rata_capaian' as RealisasiFormulaType,
                    title: 'Rata-Rata Capaian',
                    desc: 'Rata-rata % capaian komponen/turunan',
                  },
                  {
                    id: 'rasio_persentase' as RealisasiFormulaType,
                    title: 'Rasio Persentase',
                    desc: '(Pembilang ÷ Penyebut) × Pengali',
                  },
                  {
                    id:
                      formula === 'khusus_adm_keuangan'
                        ? ('khusus_adm_keuangan' as RealisasiFormulaType)
                        : ('khusus_keselarasan' as RealisasiFormulaType),
                    title: 'Formula Khusus',
                    desc: 'Keselarasan PD / Adm. Keuangan PD',
                  },
                ] as const
              ).map((opt) => {
                const isSelected =
                  opt.title === 'Formula Khusus'
                    ? isSpecialFormula
                    : formula === opt.id;
                return (
                  <button
                    key={opt.title}
                    type="button"
                    onClick={() => handleSelectFormula(opt.id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'border-amber-600 bg-amber-500/10 dark:bg-amber-500/15 text-zinc-900 dark:text-zinc-100'
                        : 'border-zinc-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/60 hover:bg-stone-100 dark:hover:bg-zinc-800/70 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    <div className="font-bold text-xs flex items-center justify-between gap-1">
                      <span>{opt.title}</span>
                      {isSelected && (
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 leading-snug">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* PANEL INPUT FORMULA 1: NILAI TUNGGAL */}
            {formula === 'nilai_tunggal' && (
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-xs">
                    2. Input Realisasi Nilai Tunggal per Triwulan ({row.satuan})
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setTunggalInputs([
                          twAktif[0] ? String(row.targetTw[0]) : tunggalInputs[0],
                          twAktif[1] ? String(row.targetTw[1]) : tunggalInputs[1],
                          twAktif[2] ? String(row.targetTw[2]) : tunggalInputs[2],
                          twAktif[3] ? String(row.targetTw[3]) : tunggalInputs[3],
                        ])
                      }
                      className="min-h-8 px-2.5 py-1 rounded-lg bg-stone-200/80 dark:bg-zinc-800 hover:bg-stone-300 dark:hover:bg-zinc-700 text-[11px] font-semibold"
                    >
                      Samakan Target TW
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTunggalInputs([
                          twAktif[0] ? '' : tunggalInputs[0],
                          twAktif[1] ? '' : tunggalInputs[1],
                          twAktif[2] ? '' : tunggalInputs[2],
                          twAktif[3] ? '' : tunggalInputs[3],
                        ])
                      }
                      className="min-h-8 px-2.5 py-1 rounded-lg bg-stone-200/80 dark:bg-zinc-800 hover:bg-stone-300 dark:hover:bg-zinc-700 text-[11px] font-semibold"
                    >
                      Kosongkan
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(['TW I', 'TW II', 'TW III', 'TW IV'] as const).map(
                    (label, idx) => {
                      const isLockedTw = !twAktif[idx];
                      return (
                        <div key={label} className="space-y-1">
                          <label
                            htmlFor={`tunggal-tw-${idx}`}
                            className="flex items-center justify-between gap-1 text-[11px] font-mono font-bold text-zinc-700 dark:text-zinc-300"
                          >
                            <span>
                              {label}{' '}
                              <span className="font-normal text-zinc-600 dark:text-zinc-400">
                                (T: {row.targetTw[idx]})
                              </span>
                            </span>
                            {isLockedTw && (
                              <Lock
                                className="w-3 h-3 text-rose-500 shrink-0"
                                aria-label="Triwulan terkunci"
                              />
                            )}
                          </label>
                          <input
                            id={`tunggal-tw-${idx}`}
                            type="number"
                            step="any"
                            disabled={isLockedTw}
                            placeholder={isLockedTw ? 'Terkunci' : 'Belum diisi'}
                            value={tunggalInputs[idx]}
                            onChange={(e) => {
                              if (isLockedTw) return;
                              const next: [string, string, string, string] = [
                                ...tunggalInputs,
                              ] as [string, string, string, string];
                              next[idx] = e.target.value;
                              setTunggalInputs(next);
                            }}
                            className={`w-full min-h-9 px-3 py-1.5 rounded-lg border font-mono font-bold text-xs ${
                              isLockedTw
                                ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900/50 text-zinc-500 cursor-not-allowed'
                                : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100'
                            }`}
                          />
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            )}

            {/* PANEL INPUT FORMULA 2: RATA-RATA CAPAIAN */}
            {formula === 'rata_rata_capaian' && (
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/60 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="font-bold text-xs">
                    2. Sumber Komponen Rata-Rata Capaian
                  </div>

                  <div className="flex items-center gap-1 bg-white dark:bg-zinc-900 p-1 rounded-lg border border-zinc-200 dark:border-zinc-800 w-fit">
                    {row.childRefs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setRataSource('otomatis_turunan')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                          rataSource === 'otomatis_turunan'
                            ? 'bg-amber-700 text-white'
                            : 'text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        Otomatis Turunan ({row.childRefs.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setRataSource('komponen_manual')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                        rataSource === 'komponen_manual' || row.childRefs.length === 0
                          ? 'bg-amber-700 text-white'
                          : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      Komponen Manual
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-[11px]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rataCap100}
                      onChange={(e) => setRataCap100(e.target.checked)}
                      className="rounded border-zinc-300 text-amber-700"
                    />
                    <span>Batasi capaian komponen maks. 100%</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rataIgnoreZero}
                      onChange={(e) => setRataIgnoreZero(e.target.checked)}
                      className="rounded border-zinc-300 text-amber-700"
                    />
                    <span>Abaikan komponen dengan Target Tahunan = 0</span>
                  </label>
                </div>

                {(rataSource === 'komponen_manual' || row.childRefs.length === 0) && (
                  <div className="space-y-2">
                    {rataKomponen.map((item, idx) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            aria-label={`Nama komponen capaian ${idx + 1}`}
                            placeholder="Nama komponen capaian..."
                            value={item.nama}
                            onChange={(e) => {
                              const next = [...rataKomponen];
                              next[idx] = { ...item, nama: e.target.value };
                              setRataKomponen(next);
                            }}
                            className="flex-1 min-h-8 px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs font-semibold"
                          />
                          {rataKomponen.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Hapus komponen ${item.nama || idx + 1}`}
                              onClick={() =>
                                setRataKomponen(
                                  rataKomponen.filter((_, i) => i !== idx)
                                )
                              }
                              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {(['TW I', 'TW II', 'TW III', 'TW IV'] as const).map(
                            (twLabel, qIdx) => (
                              <div
                                key={twLabel}
                                className="p-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1"
                              >
                                <div className="text-[10px] font-mono font-bold text-zinc-600 dark:text-zinc-400">
                                  {twLabel}
                                </div>
                                <div className="grid grid-cols-2 gap-1">
                                  <input
                                    type="number"
                                    step="any"
                                    aria-label={`Target ${twLabel} ${item.nama}`}
                                    placeholder="Target"
                                    value={item.targetTw[qIdx] ?? ''}
                                    onChange={(e) => {
                                      const next = [...rataKomponen];
                                      const nextT = [...item.targetTw];
                                      nextT[qIdx] = parseOptionalNumber(e.target.value);
                                      next[idx] = { ...item, targetTw: nextT };
                                      setRataKomponen(next);
                                    }}
                                    className="w-full px-1.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-[11px]"
                                  />
                                  <input
                                    type="number"
                                    step="any"
                                    disabled={!twAktif[qIdx]}
                                    aria-label={`Realisasi ${twLabel} ${item.nama}`}
                                    placeholder={!twAktif[qIdx] ? 'Terkunci' : 'Real'}
                                    value={item.realTw[qIdx] ?? ''}
                                    onChange={(e) => {
                                      if (!twAktif[qIdx]) return;
                                      const next = [...rataKomponen];
                                      const nextR = [...item.realTw];
                                      nextR[qIdx] = parseOptionalNumber(e.target.value);
                                      next[idx] = { ...item, realTw: nextR };
                                      setRataKomponen(next);
                                    }}
                                    className={`w-full px-1.5 py-1 rounded border font-mono text-[11px] font-bold ${
                                      !twAktif[qIdx]
                                        ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900/50 text-zinc-500 cursor-not-allowed'
                                        : 'border-amber-500/60 dark:border-amber-600/60 bg-white dark:bg-zinc-900'
                                    }`}
                                  />
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setRataKomponen([
                          ...rataKomponen,
                          {
                            id: `komp-${Date.now()}`,
                            nama: `Komponen ${rataKomponen.length + 1}`,
                            satuan: row.satuan || 'Unit',
                            targetTw: [0, 0, 0, 0],
                            realTw: [null, null, null, null],
                          },
                        ])
                      }
                      className="px-3 py-1.5 rounded-lg bg-stone-200/80 dark:bg-zinc-800 hover:bg-stone-300 dark:hover:bg-zinc-700 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Komponen</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* PANEL INPUT FORMULA 3: RASIO PERSENTASE */}
            {formula === 'rasio_persentase' && (
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/60 space-y-3">
                <div className="font-bold text-xs">
                  2. Konfigurasi Rasio (Pembilang ÷ Penyebut × Pengali)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label
                      htmlFor="rasio-lbl-p"
                      className="block text-[11px] text-zinc-600 dark:text-zinc-400 mb-1"
                    >
                      Label Pembilang
                    </label>
                    <input
                      id="rasio-lbl-p"
                      type="text"
                      value={rasioLabelPembilang}
                      onChange={(e) => setRasioLabelPembilang(e.target.value)}
                      className="w-full min-h-8 px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="rasio-lbl-d"
                      className="block text-[11px] text-zinc-600 dark:text-zinc-400 mb-1"
                    >
                      Label Penyebut
                    </label>
                    <input
                      id="rasio-lbl-d"
                      type="text"
                      value={rasioLabelPenyebut}
                      onChange={(e) => setRasioLabelPenyebut(e.target.value)}
                      className="w-full min-h-8 px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="rasio-pengali"
                      className="block text-[11px] text-zinc-600 dark:text-zinc-400 mb-1"
                    >
                      Konstanta Pengali
                    </label>
                    <input
                      id="rasio-pengali"
                      type="number"
                      step="any"
                      value={rasioPengali}
                      onChange={(e) => setRasioPengali(e.target.value)}
                      className="w-full min-h-8 px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="rasio-mode-sd"
                      className="block text-[11px] text-zinc-600 dark:text-zinc-400 mb-1"
                    >
                      Hitung s.d. TW
                    </label>
                    <select
                      id="rasio-mode-sd"
                      value={rasioModeSdTw}
                      onChange={(e) =>
                        setRasioModeSdTw(
                          e.target.value as
                            | 'mengikuti_tipe_renaksi'
                            | 'kumulatif_pembilang_penyebut'
                        )
                      }
                      className="w-full min-h-8 px-2 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                    >
                      <option value="mengikuti_tipe_renaksi">
                        Ikuti Tipe Indikator ({TIPE_INDIKATOR_LABELS[activeTipe]})
                      </option>
                      <option value="kumulatif_pembilang_penyebut">
                        Sum Pembilang ÷ Sum Penyebut
                      </option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {(['TW I', 'TW II', 'TW III', 'TW IV'] as const).map(
                    (label, idx) => (
                      <div
                        key={label}
                        className="p-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2"
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono font-bold">
                          <span>{label}</span>
                          <span className="text-amber-700 dark:text-amber-400">
                            {formatNumDisplay(liveMetrics.realTw[idx], '%')}
                          </span>
                        </div>
                        <div>
                          <label
                            htmlFor={`rasio-pembilang-${idx}`}
                            className="flex items-center justify-between gap-1 text-[10px] text-zinc-600 dark:text-zinc-400"
                          >
                            <span className="truncate">{rasioLabelPembilang || 'Pembilang'}</span>
                            {!twAktif[idx] && (
                              <Lock className="w-3 h-3 text-rose-500 shrink-0" />
                            )}
                          </label>
                          <input
                            id={`rasio-pembilang-${idx}`}
                            type="number"
                            step="any"
                            disabled={!twAktif[idx]}
                            placeholder={!twAktif[idx] ? 'Terkunci' : 'Kosong'}
                            value={rasioInputs[idx].pembilang}
                            onChange={(e) => {
                              if (!twAktif[idx]) return;
                              const next = [...rasioInputs];
                              next[idx] = {
                                ...next[idx],
                                pembilang: e.target.value,
                              };
                              setRasioInputs(next);
                            }}
                            className={`w-full mt-0.5 px-2 py-1 rounded border font-mono text-xs font-bold ${
                              !twAktif[idx]
                                ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900/50 text-zinc-500 cursor-not-allowed'
                                : 'border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950'
                            }`}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`rasio-penyebut-${idx}`}
                            className="block text-[10px] text-zinc-600 dark:text-zinc-400"
                          >
                            {rasioLabelPenyebut || 'Penyebut'}
                          </label>
                          <input
                            id={`rasio-penyebut-${idx}`}
                            type="number"
                            step="any"
                            disabled={!twAktif[idx]}
                            placeholder={!twAktif[idx] ? 'Terkunci' : 'Kosong'}
                            value={rasioInputs[idx].penyebut}
                            onChange={(e) => {
                              if (!twAktif[idx]) return;
                              const next = [...rasioInputs];
                              next[idx] = {
                                ...next[idx],
                                penyebut: e.target.value,
                              };
                              setRasioInputs(next);
                            }}
                            className={`w-full mt-0.5 px-2 py-1 rounded border font-mono text-xs ${
                              !twAktif[idx]
                                ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900/50 text-zinc-500 cursor-not-allowed'
                                : 'border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950'
                            }`}
                          />
                        </div>
                      </div>
                    )
                  )}
                </div>
              </div>
            )}

            {/* PANEL INPUT FORMULA 4: FORMULA KHUSUS */}
            {isSpecialFormula && (
              <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-xs flex items-center gap-1.5">
                      <Calculator
                        className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <span>2. Konfigurasi Formula Khusus</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Pilih Jenis Formula Khusus"
                      value={formula}
                      onChange={(e) => {
                        const f = e.target.value as
                          | 'khusus_keselarasan'
                          | 'khusus_adm_keuangan';
                        setFormula(f);
                        setKhususKomponen(buildDefaultKhususKomponen(f));
                      }}
                      className="min-h-8 px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold"
                    >
                      <option value="khusus_keselarasan">
                        Keselarasan Perencanaan, Evaluasi & Keuangan PD
                      </option>
                      <option value="khusus_adm_keuangan">
                        Ketercapaian Administrasi Keuangan PD
                      </option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setKhususKomponen(
                          buildDefaultKhususKomponen(
                            formula as
                              | 'khusus_keselarasan'
                              | 'khusus_adm_keuangan'
                          )
                        )
                      }
                      className="min-h-8 px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Komponen</span>
                    </button>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono text-zinc-700 dark:text-zinc-300 flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    {formula === 'khusus_keselarasan'
                      ? 'Rumus Capaian = (Keselarasan + Kinerja Program + Kinerja Keuangan) / 3. Kosongkan override di bawah untuk menggunakan perhitungan otomatis 3 pilar.'
                      : 'Rumus: Seperti Rata-rata Capaian sub kegiatan di bawahnya, khusus sub kegiatan Gaji ASN bernilai 1/4 × 100 = 25% per TW saat terealisasi.'}
                  </span>
                </div>

                {formula === 'khusus_keselarasan' && (() => {
                  const ctx = row.keselarasanContext;
                  const hasCustomDpa = dpaTwInputs.some(
                    (item) =>
                      item.dpaTahunN.trim() !== '' ||
                      item.sesuaiTahunN.trim() !== '' ||
                      item.dpaTahunN1.trim() !== '' ||
                      item.sesuaiTahunN1.trim() !== ''
                  );

                  return (
                    <div className="p-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                            Pilar 1: Keselarasan Renja Tahun {selectedYear} (n) &amp; Tahun{' '}
                            {selectedYear + 1} (n+1) per Triwulan
                          </div>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            Tanpa target per pilar. Nilai akhir Pilar 1 tiap TW = rata-rata
                            Keselarasan Tahun n &amp; n+1 (kosongkan untuk memakai nilai otomatis
                            dari Data Renja &amp; Renstra).
                          </p>
                        </div>
                        {hasCustomDpa && (
                          <button
                            type="button"
                            onClick={() =>
                              setDpaTwInputs([
                                { dpaTahunN: '', sesuaiTahunN: '', dpaTahunN1: '', sesuaiTahunN1: '' },
                                { dpaTahunN: '', sesuaiTahunN: '', dpaTahunN1: '', sesuaiTahunN1: '' },
                                { dpaTahunN: '', sesuaiTahunN: '', dpaTahunN1: '', sesuaiTahunN1: '' },
                                { dpaTahunN: '', sesuaiTahunN: '', dpaTahunN1: '', sesuaiTahunN1: '' },
                              ])
                            }
                            className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:underline"
                          >
                            Reset Otomatis
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {(['TW I', 'TW II', 'TW III', 'TW IV'] as const).map(
                          (twLabel, qIdx) => {
                            const isLockedTw = !twAktif[qIdx];
                            const item = dpaTwInputs[qIdx];
                            const effDpaN =
                              parseOptionalNumber(item.dpaTahunN) ??
                              ctx?.defaultDpaTahunN ??
                              0;
                            const effSesuaiN =
                              parseOptionalNumber(item.sesuaiTahunN) ??
                              ctx?.defaultSesuaiTahunN ??
                              0;
                            const effDpaN1 =
                              parseOptionalNumber(item.dpaTahunN1) ??
                              ctx?.defaultDpaTahunN1 ??
                              0;
                            const effSesuaiN1 =
                              parseOptionalNumber(item.sesuaiTahunN1) ??
                              ctx?.defaultSesuaiTahunN1 ??
                              0;
                            const pctN = effSesuaiN > 0 ? (effDpaN / effSesuaiN) * 100 : 0;
                            const pctN1 = effSesuaiN1 > 0 ? (effDpaN1 / effSesuaiN1) * 100 : 0;
                            const avgPct = (pctN + pctN1) / 2;

                            const updateTwField = (
                              field: keyof DpaTwStr,
                              val: string
                            ) => {
                              if (isLockedTw) return;
                              const next = [...dpaTwInputs] as [
                                DpaTwStr,
                                DpaTwStr,
                                DpaTwStr,
                                DpaTwStr,
                              ];
                              next[qIdx] = { ...item, [field]: val };
                              setDpaTwInputs(next);
                            };

                            return (
                              <div
                                key={twLabel}
                                className="p-2.5 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-800 dark:text-zinc-200">
                                    <span>{twLabel}</span>
                                    {isLockedTw && (
                                      <Lock className="w-3 h-3 text-rose-500 shrink-0" />
                                    )}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 font-mono text-[10px] font-bold">
                                    Rata-rata: {formatNumberId(avgPct, 2)}%
                                  </span>
                                </div>

                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                                    <span>1. Renja Tahun {selectedYear} (n)</span>
                                    <span className="font-mono text-amber-700 dark:text-amber-400">
                                      {formatNumberId(pctN, 2)}%
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <div>
                                      <label
                                        htmlFor={`keselarasan-dpa-n-${qIdx}`}
                                        className="block text-[10px] font-mono text-zinc-500 mb-0.5"
                                      >
                                        DPA SIPD
                                      </label>
                                      <input
                                        id={`keselarasan-dpa-n-${qIdx}`}
                                        type="number"
                                        step="1"
                                        min="0"
                                        disabled={isLockedTw}
                                        placeholder={`Auto: ${ctx?.defaultDpaTahunN ?? 0}`}
                                        value={item.dpaTahunN}
                                        onChange={(e) =>
                                          updateTwField('dpaTahunN', e.target.value)
                                        }
                                        className="w-full min-h-7 px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-xs disabled:opacity-60"
                                      />
                                    </div>
                                    <div>
                                      <label
                                        htmlFor={`keselarasan-sesuai-n-${qIdx}`}
                                        className="block text-[10px] font-mono text-zinc-500 mb-0.5"
                                      >
                                        Sesuai Renstra
                                      </label>
                                      <input
                                        id={`keselarasan-sesuai-n-${qIdx}`}
                                        type="number"
                                        step="1"
                                        min="0"
                                        disabled={isLockedTw}
                                        placeholder={`Auto: ${ctx?.defaultSesuaiTahunN ?? 0}`}
                                        value={item.sesuaiTahunN}
                                        onChange={(e) =>
                                          updateTwField('sesuaiTahunN', e.target.value)
                                        }
                                        className="w-full min-h-7 px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-xs disabled:opacity-60"
                                      />
                                    </div>
                                  </div>
                                </div>

                                <div className="space-y-1.5 pt-1 border-t border-zinc-200 dark:border-zinc-800">
                                  <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                                    <span>2. Renja Tahun {selectedYear + 1} (n+1)</span>
                                    <span className="font-mono text-amber-700 dark:text-amber-400">
                                      {formatNumberId(pctN1, 2)}%
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <div>
                                      <label
                                        htmlFor={`keselarasan-dpa-n1-${qIdx}`}
                                        className="block text-[10px] font-mono text-zinc-500 mb-0.5"
                                      >
                                        DPA SIPD
                                      </label>
                                      <input
                                        id={`keselarasan-dpa-n1-${qIdx}`}
                                        type="number"
                                        step="1"
                                        min="0"
                                        disabled={isLockedTw}
                                        placeholder={`Auto: ${ctx?.defaultDpaTahunN1 ?? 0}`}
                                        value={item.dpaTahunN1}
                                        onChange={(e) =>
                                          updateTwField('dpaTahunN1', e.target.value)
                                        }
                                        className="w-full min-h-7 px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-xs disabled:opacity-60"
                                      />
                                    </div>
                                    <div>
                                      <label
                                        htmlFor={`keselarasan-sesuai-n1-${qIdx}`}
                                        className="block text-[10px] font-mono text-zinc-500 mb-0.5"
                                      >
                                        Sesuai Renstra
                                      </label>
                                      <input
                                        id={`keselarasan-sesuai-n1-${qIdx}`}
                                        type="number"
                                        step="1"
                                        min="0"
                                        disabled={isLockedTw}
                                        placeholder={`Auto: ${ctx?.defaultSesuaiTahunN1 ?? 0}`}
                                        value={item.sesuaiTahunN1}
                                        onChange={(e) =>
                                          updateTwField('sesuaiTahunN1', e.target.value)
                                        }
                                        className="w-full min-h-7 px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-xs disabled:opacity-60"
                                      />
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          }
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Input Langsung Nilai Realisasi per TW (Utama untuk Keselarasan, Opsional untuk Adm. Keuangan) */}
                <div className="p-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                      {formula === 'khusus_keselarasan'
                        ? 'Input Nilai Realisasi Keselarasan per TW (%)'
                        : 'Override Langsung Nilai Akhir per TW (Opsional)'}
                    </span>
                    {tunggalInputs.some((v) => v.trim() !== '') && (
                      <button
                        type="button"
                        onClick={() => setTunggalInputs(['', '', '', ''])}
                        className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:underline"
                      >
                        Kosongkan Override
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['TW I', 'TW II', 'TW III', 'TW IV'] as const).map(
                      (label, idx) => {
                        const isLockedTw = !twAktif[idx];
                        return (
                          <div key={label}>
                            <label
                              htmlFor={`khusus-override-${idx}`}
                              className="flex items-center justify-between gap-1 text-[10px] font-mono font-bold text-zinc-600 dark:text-zinc-400 mb-0.5"
                            >
                              <span>
                                {label} (T: {row.targetTw[idx]})
                              </span>
                              {isLockedTw && (
                                <Lock className="w-3 h-3 text-rose-500 shrink-0" />
                              )}
                            </label>
                            <input
                              id={`khusus-override-${idx}`}
                              type="number"
                              step="any"
                              disabled={isLockedTw}
                              placeholder={
                                isLockedTw
                                  ? 'Terkunci'
                                  : formula === 'khusus_keselarasan'
                                  ? 'Input %'
                                  : 'Otomatis'
                              }
                              value={tunggalInputs[idx]}
                              onChange={(e) => {
                                if (isLockedTw) return;
                                const next: [string, string, string, string] = [
                                  ...tunggalInputs,
                                ] as [string, string, string, string];
                                next[idx] = e.target.value;
                                setTunggalInputs(next);
                              }}
                              className={`w-full min-h-8 px-2.5 py-1 rounded-lg border font-mono text-xs font-bold ${
                                isLockedTw
                                  ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900/50 text-zinc-500 cursor-not-allowed'
                                  : 'border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950'
                              }`}
                            />
                          </div>
                        );
                      }
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-[11px]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={khususCap100}
                      onChange={(e) => setKhususCap100(e.target.checked)}
                      className="rounded border-zinc-300 text-amber-700"
                    />
                    <span>Batasi capaian pilar maks. 100%</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={khususIgnoreZero}
                      onChange={(e) => setKhususIgnoreZero(e.target.checked)}
                      className="rounded border-zinc-300 text-amber-700"
                    />
                    <span>
                      Hanya hitung komponen dengan Target Tahunan &gt; 0 pada tahapan aktif
                    </span>
                  </label>
                </div>

                <div className="space-y-2">
                  {khususKomponen.map((comp, idx) => (
                    <div
                      key={comp.id}
                      className="p-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2 font-semibold text-xs flex-1 min-w-[200px]">
                          <input
                            type="checkbox"
                            aria-label={`Aktifkan komponen ${comp.label || idx + 1}`}
                            checked={comp.enabled}
                            onChange={(e) => {
                              const next = [...khususKomponen];
                              next[idx] = { ...comp, enabled: e.target.checked };
                              setKhususKomponen(next);
                            }}
                            className="rounded border-zinc-300 text-amber-700"
                          />
                          <input
                            type="text"
                            aria-label={`Nama komponen khusus ${idx + 1}`}
                            value={comp.label}
                            onChange={(e) => {
                              const next = [...khususKomponen];
                              next[idx] = { ...comp, label: e.target.value };
                              setKhususKomponen(next);
                            }}
                            className="flex-1 min-w-0 px-2 py-1 rounded border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-xs font-semibold"
                          />
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center gap-1 text-[11px]">
                            <label
                              htmlFor={`khusus-bobot-${idx}`}
                              className="text-zinc-600 dark:text-zinc-400"
                            >
                              Bobot:
                            </label>
                            <input
                              id={`khusus-bobot-${idx}`}
                              type="number"
                              step="any"
                              value={comp.bobot}
                              onChange={(e) => {
                                const next = [...khususKomponen];
                                next[idx] = {
                                  ...comp,
                                  bobot: Number(e.target.value) || 0,
                                };
                                setKhususKomponen(next);
                              }}
                              className="w-16 px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-xs text-right"
                            />
                          </div>

                          <select
                            aria-label={`Sumber ${comp.label}`}
                            value={comp.sourceType}
                            onChange={(e) => {
                              const next = [...khususKomponen];
                              next[idx] = {
                                ...comp,
                                sourceType: e.target.value as 'tree_node' | 'manual',
                                manualTargetTw: comp.manualTargetTw || [100, 100, 100, 100],
                                manualRealTw: comp.manualRealTw || [null, null, null, null],
                              };
                              setKhususKomponen(next);
                            }}
                            className="min-h-8 px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-[11px] font-semibold"
                          >
                            {comp.targetRefIds && comp.targetRefIds.length > 0 && (
                              <option value="tree_node">Otomatis Hierarki</option>
                            )}
                            <option value="manual">Input Manual</option>
                          </select>

                          {khususKomponen.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Hapus komponen ${comp.label || idx + 1}`}
                              onClick={() =>
                                setKhususKomponen(
                                  khususKomponen.filter((_, i) => i !== idx)
                                )
                              }
                              className="min-h-8 min-w-8 inline-flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      {comp.sourceType === 'manual' && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                          {(['TW I', 'TW II', 'TW III', 'TW IV'] as const).map(
                            (twLabel, qIdx) => {
                              const isKeuanganInput =
                                formula === 'khusus_keselarasan' &&
                                (comp.id === 'pilar-keuangan' ||
                                  comp.label.toLowerCase().includes('keuangan'));
                              const autoSerapan = isKeuanganInput
                                ? row.keselarasanContext?.autoKeuanganSerapanSdTw[qIdx] ?? null
                                : null;
                              const angkasTahapanLabel = qIdx < 2 ? 'Penetapan' : 'Perubahan';
                              return (
                                <div
                                  key={twLabel}
                                  className="p-2 rounded bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                                    <span>
                                      {twLabel}{' '}
                                      {isKeuanganInput ? `(${angkasTahapanLabel})` : '(T / Real)'}
                                    </span>
                                    {isKeuanganInput && autoSerapan !== null && (
                                      <span className="text-amber-700 dark:text-amber-400 font-bold">
                                        Auto: {formatNumberId(autoSerapan, 1)}%
                                      </span>
                                    )}
                                  </div>
                                  <div className={isKeuanganInput ? '' : 'grid grid-cols-2 gap-1'}>
                                    {!isKeuanganInput && (
                                      <input
                                        type="number"
                                        step="any"
                                        aria-label={`Target ${twLabel} ${comp.label || idx + 1}`}
                                        placeholder="T"
                                        value={comp.manualTargetTw?.[qIdx] ?? ''}
                                        onChange={(e) => {
                                          const next = [...khususKomponen];
                                          const arr = [
                                            ...(comp.manualTargetTw || [0, 0, 0, 0]),
                                          ];
                                          arr[qIdx] = parseOptionalNumber(e.target.value);
                                          next[idx] = { ...comp, manualTargetTw: arr };
                                          setKhususKomponen(next);
                                        }}
                                        className="w-full px-1.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-[11px]"
                                      />
                                    )}
                                    <input
                                      type="number"
                                      step="any"
                                      disabled={!twAktif[qIdx]}
                                      aria-label={`Realisasi ${twLabel} ${comp.label || idx + 1}`}
                                      placeholder={
                                        !twAktif[qIdx]
                                          ? 'Kunci'
                                          : isKeuanganInput
                                          ? autoSerapan !== null
                                            ? `${formatNumberId(autoSerapan, 1)}%`
                                            : 'Auto %'
                                          : 'R'
                                      }
                                      value={comp.manualRealTw?.[qIdx] ?? ''}
                                      onChange={(e) => {
                                        if (!twAktif[qIdx]) return;
                                        const next = [...khususKomponen];
                                        const arr = [
                                          ...(comp.manualRealTw || [null, null, null, null]),
                                        ];
                                        arr[qIdx] = parseOptionalNumber(e.target.value);
                                        next[idx] = { ...comp, manualRealTw: arr };
                                        setKhususKomponen(next);
                                      }}
                                      className={`w-full px-1.5 py-1 rounded border font-mono text-[11px] font-bold ${
                                        !twAktif[qIdx]
                                          ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900/50 text-zinc-500 cursor-not-allowed'
                                          : 'border-amber-500/60 bg-white dark:bg-zinc-900'
                                      }`}
                                    />
                                  </div>
                                </div>
                              );
                            }
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setKhususKomponen([
                        ...khususKomponen,
                        {
                          id: `khusus-extra-${Date.now()}`,
                          label: `Komponen Tambahan ${khususKomponen.length + 1}`,
                          sourceType: 'manual',
                          bobot: 1,
                          enabled: true,
                          manualTargetTw: [100, 100, 100, 100],
                          manualRealTw: [null, null, null, null],
                        },
                      ])
                    }
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Komponen Tambahan</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* RINCIAN KOMPONEN BREAKDOWN (Jika formula Rata-Rata atau Formula Khusus) */}
        {liveMetrics.breakdownItems.length > 0 && (
          <div className="space-y-2">
            <div className="font-bold text-xs text-zinc-800 dark:text-zinc-200">
              Rincian Capaian Komponen thd. Target Tahunan ({FORMULA_LABELS[liveMetrics.formula]})
            </div>
            <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-[11px] text-left border-collapse">
                <thead>
                  <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 font-mono text-[10px] uppercase text-zinc-600 dark:text-zinc-400">
                    <th className="py-2 px-3">Komponen / Turunan</th>
                    <th className="py-2 px-2 text-center">Bobot</th>
                    <th className="py-2 px-2 text-center">TW I</th>
                    <th className="py-2 px-2 text-center">TW II</th>
                    <th className="py-2 px-2 text-center">TW III</th>
                    <th className="py-2 px-2 text-center">TW IV</th>
                    <th className="py-2 px-2 text-center">s.d. Akhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {liveMetrics.breakdownItems.map((b) => {
                    const isKonversiAngkas =
                      b.kodeLabel?.includes('Konversi') ||
                      b.id === 'pilar-keuangan';
                    return (
                      <tr key={b.id} className="bg-white dark:bg-zinc-900">
                        <td className="py-2 px-3">
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {b.label}
                          </div>
                          {b.kodeLabel && (
                            <div className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                              {b.kodeLabel}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2 text-center font-mono">
                          {b.bobot}
                        </td>
                        {[0, 1, 2, 3].map((qIdx) => (
                          <td
                            key={qIdx}
                            className="py-2 px-2 text-center font-mono"
                          >
                            <div className="font-bold">
                              {b.capTw[qIdx] !== null ? `${b.capTw[qIdx]}%` : '-'}
                            </div>
                            <div className="text-[10px] text-zinc-600 dark:text-zinc-400">
                              {isKonversiAngkas
                                ? `Serapan: ${formatNumDisplay(b.realTw[qIdx], '%')}`
                                : `${formatNumDisplay(b.realTw[qIdx])} / ${b.targetTahunan}`}
                            </div>
                          </td>
                        ))}
                        <td className="py-2 px-2 text-center font-mono font-bold text-amber-700 dark:text-amber-400">
                          {b.capTahunan !== null ? `${b.capTahunan}%` : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TABEL HASIL PERHITUNGAN LENGKAP (PER TW & s.d. TW) */}
        <div className="space-y-2">
          <div className="font-bold text-xs text-zinc-800 dark:text-zinc-200">
            Rekapitulasi Target, Realisasi & Capaian ({liveMetrics.formulaSourceSummary})
          </div>
          <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
            <table className="w-full text-xs text-center border-collapse">
              <thead>
                <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                  <th className="py-2.5 px-3 text-left">Baris Matriks</th>
                  <th className="py-2.5 px-2">TW I</th>
                  <th className="py-2.5 px-2">TW II</th>
                  <th className="py-2.5 px-2">TW III</th>
                  <th className="py-2.5 px-2">TW IV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 font-mono">
                <tr className="bg-white dark:bg-zinc-900">
                  <td className="py-2 px-3 text-left font-sans font-semibold text-zinc-700 dark:text-zinc-300">
                    Target per TW ({row.satuan})
                  </td>
                  {liveMetrics.targetTw.map((t, i) => (
                    <td key={i} className="py-2 px-2">
                      {t}
                    </td>
                  ))}
                </tr>
                <tr className="bg-white dark:bg-zinc-900">
                  <td className="py-2 px-3 text-left font-sans font-bold text-zinc-900 dark:text-zinc-100">
                    Realisasi per TW
                  </td>
                  {liveMetrics.realTw.map((r, i) => (
                    <td key={i} className="py-2 px-2 font-extrabold">
                      {formatNumDisplay(r)}
                    </td>
                  ))}
                </tr>
                <tr className="bg-stone-50/70 dark:bg-zinc-950/60">
                  <td className="py-2 px-3 text-left font-sans font-bold text-zinc-700 dark:text-zinc-300">
                    Capaian per TW (%)
                  </td>
                  {liveMetrics.capTw.map((c, i) => (
                    <td
                      key={i}
                      className={`py-2 px-2 font-bold ${
                        c === null
                          ? 'text-zinc-400'
                          : c >= 100
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : c >= 70
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {c !== null ? `${c}%` : '-'}
                    </td>
                  ))}
                </tr>
                <tr className="bg-white dark:bg-zinc-900">
                  <td className="py-2 px-3 text-left font-sans font-semibold text-zinc-700 dark:text-zinc-300">
                    Target s.d. TW ({row.satuan})
                  </td>
                  <td className="py-2 px-2">{sdTargetPreview.sdTw1}</td>
                  <td className="py-2 px-2">{sdTargetPreview.sdTw2}</td>
                  <td className="py-2 px-2">{sdTargetPreview.sdTw3}</td>
                  <td className="py-2 px-2">{sdTargetPreview.sdTw4}</td>
                </tr>
                <tr className="bg-white dark:bg-zinc-900">
                  <td className="py-2 px-3 text-left font-sans font-bold text-zinc-900 dark:text-zinc-100">
                    Realisasi s.d. TW
                  </td>
                  {liveMetrics.realSdTw.map((rs, i) => (
                    <td key={i} className="py-2 px-2 font-extrabold">
                      {formatNumDisplay(rs)}
                    </td>
                  ))}
                </tr>
                <tr className="bg-amber-500/10 dark:bg-amber-950/30">
                  <td className="py-2 px-3 text-left font-sans font-extrabold text-amber-800 dark:text-amber-300">
                    Capaian s.d. TW (%)
                  </td>
                  {liveMetrics.capSdTw.map((cs, i) => (
                    <td
                      key={i}
                      className={`py-2 px-2 font-extrabold ${
                        cs === null
                          ? 'text-zinc-400'
                          : cs >= 100
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : cs >= 70
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {cs !== null ? `${cs}%` : '-'}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Catatan */}
        {!isDetailMode ? (
          <div>
            <label
              htmlFor="realisasi-catatan"
              className="block font-bold text-xs mb-1 text-zinc-700 dark:text-zinc-300"
            >
              Catatan / Keterangan Kendala &amp; Tindak Lanjut (Opsional)
            </label>
            <textarea
              id="realisasi-catatan"
              rows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Catatan progres realisasi triwulanan..."
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>
        ) : (
          catatan && (
            <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs">
              <span className="font-bold">Catatan:</span> {catatan}
            </div>
          )
        )}

        {/* Footer Buttons */}
        <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-9 px-4 py-2 rounded-xl bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-bold"
          >
            Tutup
          </button>
          {!isDetailMode && effectiveEditable && (
            <button
              type="submit"
              className="min-h-9 px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Simpan Realisasi Kinerja</span>
            </button>
          )}
        </div>
      </form>
    </ModalPortal>
  );
};
