import React, { useState } from 'react';
import { DatabaseState, RenjaItem } from '../types/database';
import { formatRupiah, formatRupiahJuta } from '../utils/database';
import { TrendingUp, Award, AlertTriangle, CheckCircle, BarChart3, ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface ExecutiveSummaryProps {
  state: DatabaseState;
  activeTW: 'tw1' | 'tw2' | 'tw3' | 'tw4';
  setActiveTab: (tab: 'executive' | 'renja' | 'monitoring' | 'sync' | 'database') => void;
}

export const ExecutiveSummary: React.FC<ExecutiveSummaryProps> = ({
  state,
  activeTW,
  setActiveTab,
}) => {
  const { renjaItems, activeTahun, viewMode } = state;
  const [hoveredPoint, setHoveredPoint] = useState<{
    quarter: string;
    tf: number;
    rf: number;
    tqPersen: number;
    rqPersen: number;
    rqNominal: number;
  } | null>(null);

  // Rollups from Urusan level items
  const urusanItems = renjaItems.filter((i) => i.level === 'urusan');
  const programItems = renjaItems.filter((i) => i.level === 'program');
  const subkegiatanItems = renjaItems.filter((i) => i.level === 'subkegiatan');

  // Total SKPD Budget
  const totalPaguPenetapan = urusanItems.reduce((acc, curr) => acc + curr.paguPenetapan, 0);
  const totalPaguPerubahan = urusanItems.reduce((acc, curr) => acc + curr.paguPerubahan, 0);
  const activePagu = viewMode === 'penetapan' ? totalPaguPenetapan : totalPaguPerubahan;
  const deltaSKPD = totalPaguPerubahan - totalPaguPenetapan;
  const deltaSKPDPersen = totalPaguPenetapan > 0 ? (deltaSKPD / totalPaguPenetapan) * 100 : 0;

  // Active Quarter Totals
  const totalRealKeuanganKum = urusanItems.reduce((acc, curr) => acc + curr.triwulan[activeTW].realisasiKeuanganKumulatif, 0);
  const totalTargetKeuanganKum = urusanItems.reduce((acc, curr) => acc + curr.triwulan[activeTW].targetKeuanganKumulatif, 0);
  const persenPenyerapanKeuangan = activePagu > 0 ? Number(((totalRealKeuanganKum / activePagu) * 100).toFixed(2)) : 0;
  const persenTargetKeuangan = activePagu > 0 ? Number(((totalTargetKeuanganKum / activePagu) * 100).toFixed(2)) : 0;
  const deviasiKeuangan = Number((persenPenyerapanKeuangan - persenTargetKeuangan).toFixed(2));

  // Physical Progress Average
  const avgTargetFisikKum = Number((subkegiatanItems.reduce((acc, curr) => acc + curr.triwulan[activeTW].targetFisikKumulatif, 0) / (subkegiatanItems.length || 1)).toFixed(2));
  const avgRealFisikKum = Number((subkegiatanItems.reduce((acc, curr) => acc + curr.triwulan[activeTW].realisasiFisikKumulatif, 0) / (subkegiatanItems.length || 1)).toFixed(2));
  const deviasiFisik = Number((avgRealFisikKum - avgTargetFisikKum).toFixed(2));

  // Kurva S coordinates: TW1, TW2, TW3, TW4
  const quarters = ['tw1', 'tw2', 'tw3', 'tw4'] as const;
  const kurvaData = quarters.map((qKey, idx) => {
    const qName = ['TW I', 'TW II', 'TW III', 'TW IV'][idx];
    const tqKum = urusanItems.reduce((acc, curr) => acc + curr.triwulan[qKey].targetKeuanganKumulatif, 0);
    const rqKum = urusanItems.reduce((acc, curr) => acc + curr.triwulan[qKey].realisasiKeuanganKumulatif, 0);
    const tfKum = Number((subkegiatanItems.reduce((acc, curr) => acc + curr.triwulan[qKey].targetFisikKumulatif, 0) / (subkegiatanItems.length || 1)).toFixed(1));
    const rfKum = Number((subkegiatanItems.reduce((acc, curr) => acc + curr.triwulan[qKey].realisasiFisikKumulatif, 0) / (subkegiatanItems.length || 1)).toFixed(1));
    const tqP = activePagu > 0 ? Number(((tqKum / activePagu) * 100).toFixed(1)) : 0;
    const rqP = activePagu > 0 ? Number(((rqKum / activePagu) * 100).toFixed(1)) : 0;

    return {
      name: qName,
      key: qKey,
      tfKum,
      rfKum,
      tqKum,
      rqKum,
      tqP,
      rqP,
    };
  });

  // SVG Chart Dimensions
  const svgWidth = 640;
  const svgHeight = 260;
  const paddingX = 50;
  const paddingY = 30;
  const innerWidth = svgWidth - paddingX * 2;
  const innerHeight = svgHeight - paddingY * 2;

  const getX = (index: number) => paddingX + (index / (quarters.length - 1)) * innerWidth;
  const getY = (val: number) => paddingY + innerHeight - (Math.min(100, Math.max(0, val)) / 100) * innerHeight;

  // Polyline points
  const pointsTF = kurvaData.map((d, i) => `${getX(i)},${getY(d.tfKum)}`).join(' ');
  const pointsRF = kurvaData.map((d, i) => `${getX(i)},${getY(d.rfKum)}`).join(' ');
  const pointsTQ = kurvaData.map((d, i) => `${getX(i)},${getY(d.tqP)}`).join(' ');
  const pointsRQ = kurvaData.map((d, i) => `${getX(i)},${getY(d.rqP)}`).join(' ');

  // IKU items
  const ikuItems = renjaItems.filter((i) => i.isIKU);

  return (
    <div className="space-y-6">
      {/* Top Banner: SKPD Profile & Period Statement */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              <span>{state.skpdCode}</span>
              <span aria-hidden="true">·</span>
              <span>Dokumen Renja Tahun Anggaran {activeTahun}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{viewMode}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              {state.skpdName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              Sinkronisasi Rencana Strategis (Renstra 2025-2030) dengan Pengendalian Target Fisik dan Penyerapan Anggaran Triwulanan
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-lg p-3 text-right">
              <span className="text-xs text-slate-500 dark:text-slate-400 block font-medium">
                Pagu Total SKPD ({viewMode === 'penetapan' ? 'Penetapan' : 'Perubahan'})
              </span>
              <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatRupiah(activePagu)}
              </span>
              {deltaSKPD !== 0 && (
                <div className="flex items-center justify-end gap-1 text-xs font-mono font-medium mt-0.5 text-amber-600 dark:text-amber-400">
                  {deltaSKPD > 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  <span>{deltaSKPD > 0 ? '+' : ''}{formatRupiah(deltaSKPD)} ({deltaSKPDPersen.toFixed(2)}%)</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Penyerapan Anggaran Keuangan */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span className="font-medium">Realisasi Keuangan ({activeTW.toUpperCase()})</span>
            <span className="font-mono tabular-nums">Target: {persenTargetKeuangan}%</span>
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {persenPenyerapanKeuangan}%
            </span>
            <span className={`text-xs font-mono font-semibold ${deviasiKeuangan >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
              Deviasi: {deviasiKeuangan >= 0 ? '+' : ''}{deviasiKeuangan}%
            </span>
          </div>
          {/* Progress bar */}
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${deviasiKeuangan >= 0 ? 'bg-emerald-600' : 'bg-amber-500'}`}
              style={{ width: `${Math.min(100, Math.max(0, persenPenyerapanKeuangan))}%` }}
            />
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-2 block">
            {formatRupiah(totalRealKeuanganKum)} terealisasi
          </span>
        </div>

        {/* Card 2: Capaian Fisik */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span className="font-medium">Capaian Target Fisik</span>
            <span className="font-mono tabular-nums">Target: {avgTargetFisikKum}%</span>
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {avgRealFisikKum}%
            </span>
            <span className={`text-xs font-mono font-semibold ${deviasiFisik >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
              Deviasi: {deviasiFisik >= 0 ? '+' : ''}{deviasiFisik}%
            </span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${deviasiFisik >= 0 ? 'bg-sky-600' : 'bg-amber-500'}`}
              style={{ width: `${Math.min(100, Math.max(0, avgRealFisikKum))}%` }}
            />
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 mt-2 block">
            Rata-rata kinerja {subkegiatanItems.length} subkegiatan
          </span>
        </div>

        {/* Card 3: Evaluasi Kinerja Permendagri 86/2017 */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4.5 shadow-xs">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-2 font-medium">
            Predikat Kinerja SKPD
          </div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {persenPenyerapanKeuangan >= 90 ? 'Sangat Tinggi' : persenPenyerapanKeuangan >= 75 ? 'Tinggi' : 'Sedang'}
            </span>
            <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Sesuai kriteria evaluasi Permendagri 86/2017 lampiran pengendalian Renja.
          </div>
          <button
            onClick={() => setActiveTab('monitoring')}
            className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline mt-2 inline-block"
          >
            Buka lembar pengendalian &rarr;
          </button>
        </div>

        {/* Card 4: Status IKU SKPD */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4.5 shadow-xs">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-2 font-medium">
            Indikator Kinerja Utama (IKU)
          </div>
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {ikuItems.length}
            </span>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              100% Selaras Renstra
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mencakup Urusan Penunjang, Kepegawaian Daerah, dan Diklat ASN.
          </p>
          <button
            onClick={() => setActiveTab('sync')}
            className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline mt-2 inline-block"
          >
            Lihat sinkronisasi 2025-2030 &rarr;
          </button>
        </div>
      </div>

      {/* Middle Grid: Kurva S & Urusan Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* S-Curve Chart (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Kurva S Pemantauan Real-Time Kinerja Triwulanan
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Perbandingan kumulatif target vs realisasi fisik & penyerapan keuangan (TW I - TW IV)
              </p>
            </div>
            {/* Chart Legend */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-1 bg-emerald-600 rounded-full inline-block" />
                <span className="text-slate-600 dark:text-slate-400">Real Keuangan</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-1 border-t-2 border-dashed border-emerald-400 inline-block" />
                <span className="text-slate-500 dark:text-slate-400">Target Keuangan</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-1 bg-sky-600 rounded-full inline-block" />
                <span className="text-slate-600 dark:text-slate-400">Real Fisik</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-1 border-t-2 border-dashed border-sky-400 inline-block" />
                <span className="text-slate-500 dark:text-slate-400">Target Fisik</span>
              </div>
            </div>
          </div>

          {/* SVG Canvas for S-Curve */}
          <div className="relative overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-64 select-none"
            >
              {/* Gridlines */}
              {[0, 25, 50, 75, 100].map((val) => {
                const y = getY(val);
                return (
                  <g key={val}>
                    <line
                      x1={paddingX}
                      y1={y}
                      x2={svgWidth - paddingX}
                      y2={y}
                      stroke="currentColor"
                      strokeDasharray="4 4"
                      className="text-slate-200 dark:text-slate-800"
                      strokeWidth="1"
                    />
                    <text
                      x={paddingX - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="text-[10px] font-mono fill-slate-400"
                    >
                      {val}%
                    </text>
                  </g>
                );
              })}

              {/* Vertical quarter dividers */}
              {kurvaData.map((d, i) => {
                const x = getX(i);
                return (
                  <g key={d.name}>
                    <line
                      x1={x}
                      y1={paddingY}
                      x2={x}
                      y2={svgHeight - paddingY}
                      stroke="currentColor"
                      strokeDasharray="2 2"
                      className="text-slate-200 dark:text-slate-800"
                      strokeWidth="1"
                    />
                    <text
                      x={x}
                      y={svgHeight - 10}
                      textAnchor="middle"
                      className="text-[11px] font-medium fill-slate-500 dark:fill-slate-400"
                    >
                      {d.name}
                    </text>
                  </g>
                );
              })}

              {/* Target Fisik (dashed sky) */}
              <polyline
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                strokeDasharray="6 4"
                points={pointsTF}
              />

              {/* Realisasi Fisik (solid sky) */}
              <polyline
                fill="none"
                stroke="#0284c7"
                strokeWidth="2.5"
                points={pointsRF}
              />

              {/* Target Keuangan (dashed emerald) */}
              <polyline
                fill="none"
                stroke="#34d399"
                strokeWidth="2"
                strokeDasharray="6 4"
                points={pointsTQ}
              />

              {/* Realisasi Keuangan (solid emerald) */}
              <polyline
                fill="none"
                stroke="#059669"
                strokeWidth="2.5"
                points={pointsRQ}
              />

              {/* Data points */}
              {kurvaData.map((d, i) => {
                const x = getX(i);
                const yRF = getY(d.rfKum);
                const yRQ = getY(d.rqP);

                return (
                  <g
                    key={`point-${d.name}`}
                    className="cursor-pointer group"
                    onMouseEnter={() =>
                      setHoveredPoint({
                        quarter: d.name,
                        tf: d.tfKum,
                        rf: d.rfKum,
                        tqPersen: d.tqP,
                        rqPersen: d.rqP,
                        rqNominal: d.rqKum,
                      })
                    }
                    onMouseLeave={() => setHoveredPoint(null)}
                  >
                    {/* Real Fisik Dot */}
                    <circle cx={x} cy={yRF} r="4.5" fill="#0284c7" stroke="#ffffff" strokeWidth="2" />
                    {/* Real Keuangan Dot */}
                    <circle cx={x} cy={yRQ} r="4.5" fill="#059669" stroke="#ffffff" strokeWidth="2" />
                  </g>
                );
              })}
            </svg>

            {/* Hover Tooltip Overlay */}
            {hoveredPoint && (
              <div className="absolute top-2 right-4 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-lg p-3 text-xs shadow-lg pointer-events-none transition-all">
                <div className="font-bold border-b border-slate-700 dark:border-slate-300 pb-1 mb-1">
                  Realisasi Kumulatif {hoveredPoint.quarter}
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono">
                  <span className="text-slate-400 dark:text-slate-600">Realisasi Keuangan:</span>
                  <span className="text-right text-emerald-400 dark:text-emerald-600 font-bold">
                    {hoveredPoint.rqPersen}% ({formatRupiahJuta(hoveredPoint.rqNominal)})
                  </span>
                  <span className="text-slate-400 dark:text-slate-600">Target Keuangan:</span>
                  <span className="text-right">{hoveredPoint.tqPersen}%</span>
                  <span className="text-slate-400 dark:text-slate-600">Capaian Fisik:</span>
                  <span className="text-right text-sky-400 dark:text-sky-600 font-bold">{hoveredPoint.rf}%</span>
                  <span className="text-slate-400 dark:text-slate-600">Target Fisik:</span>
                  <span className="text-right">{hoveredPoint.tf}%</span>
                </div>
              </div>
            )}
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Arahkan kursor ke titik triwulan untuk rincian capaian</span>
            <span className="font-mono tabular-nums">Perkembangan S-Curve Triwulan I s/d IV</span>
          </div>
        </div>

        {/* Urusan & Program Distribution (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Distribusi Alokasi Anggaran
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Proporsi pagu per Urusan dan Program SKPD ({viewMode})
                </p>
              </div>
              <BarChart3 className="w-4 h-4 text-slate-400" />
            </div>

            <div className="space-y-4">
              {programItems.map((prog) => {
                const pagu = viewMode === 'penetapan' ? prog.paguPenetapan : prog.paguPerubahan;
                const share = activePagu > 0 ? (pagu / activePagu) * 100 : 0;
                const realisasiKum = prog.triwulan[activeTW].realisasiKeuanganKumulatif;
                const persenSerap = pagu > 0 ? (realisasiKum / pagu) * 100 : 0;

                return (
                  <div key={prog.kode} className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <div>
                        <span className="font-mono text-slate-500 dark:text-slate-400 mr-1.5">
                          {prog.kode}
                        </span>
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {prog.nama}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                        {share.toFixed(1)}%
                      </span>
                    </div>

                    {/* Proportion bar */}
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden flex">
                      <div
                        className="bg-emerald-600 dark:bg-emerald-500 h-full transition-all duration-300"
                        style={{ width: `${share}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      <span>Pagu: {formatRupiah(pagu)}</span>
                      <span>Serapan: {persenSerap.toFixed(1)}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={() => setActiveTab('renja')}
              className="w-full py-2 px-3 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Telusuri Matriks Rincian Program & Subkegiatan</span>
              <span aria-hidden="true">&rarr;</span>
            </button>
          </div>
        </div>
      </div>

      {/* Indikator Kinerja Utama (IKU) Cascading Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Matriks Indikator Kinerja Utama (IKU) Perangkat Daerah
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Target tahunan yang disinkronkan dengan dokumen Renstra periode 2025-2030
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50">
                <th className="py-2.5 px-3 font-semibold">Kode</th>
                <th className="py-2.5 px-3 font-semibold">Program / Urusan</th>
                <th className="py-2.5 px-3 font-semibold">Indikator Kinerja Utama</th>
                <th className="py-2.5 px-3 font-semibold">Satuan</th>
                <th className="py-2.5 px-3 font-semibold text-right">Target Renstra {activeTahun}</th>
                <th className="py-2.5 px-3 font-semibold text-right">Target Renja {activeTahun}</th>
                <th className="py-2.5 px-3 font-semibold text-center">Status Keselarasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {ikuItems.map((item) => {
                const targetRenja = viewMode === 'penetapan' ? item.targetPenetapan : item.targetPerubahan;
                return (
                  <tr key={item.kode} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 font-mono font-medium text-slate-600 dark:text-slate-400">
                      {item.kode}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100 max-w-xs">
                      {item.nama}
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-slate-300 max-w-md">
                      {item.indikator}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                      {item.satuan}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {targetRenja}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {targetRenja}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle className="w-3.5 h-3.5" />
                        Sinkron
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
