/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowUpRight,
  Building2,
  BarChart3,
  Layers,
  PieChart,
  Scale,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  AngkasDatabaseState,
  RealisasiDatabaseState,
  RenaksiDatabaseState,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
  RenstraTujuan,
} from '../types/renstra';
import { MasterBidang, MasterPegawai } from '../types/master';
import { formatRupiah } from '../utils/cascadingRenstraData';
import {
  ComputedRealisasiRow,
  computeAllRealisasiRows,
  convertKinerjaKeuanganScore,
  roundClean,
} from '../utils/realisasiData';
import {
  MONTH_NAMES_ID,
  aggregateRealisasiAnggaran,
} from '../utils/realisasiAnggaranData';
import { matchesBidangFilter } from '../utils/masterData';
import { makeRenjaRecordKey } from '../utils/renjaData';
import { MainMenuTab } from './RenstraSidebar';
import { SortableTh } from './SortableTh';
import { useTableSort } from '../utils/tableSort';

interface DashboardViewProps {
  selectedYear: number;
  tahapan: RenjaTahapanType;
  onChangeTahapan: (tahapan: RenjaTahapanType) => void;
  tujuans: RenstraTujuan[];
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  renaksiState: RenaksiDatabaseState;
  angkasState: AngkasDatabaseState;
  realisasiState: RealisasiDatabaseState;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  defaultTw?: 1 | 2 | 3 | 4;
  onNavigateTab: (tab: MainMenuTab) => void;
}

type EvalPeriodType = 1 | 2 | 3 | 4;
type QuadrantFilterType =
  | 'all'
  | 'optimal'
  | 'efisien_spj_lambat'
  | 'risiko_output'
  | 'kritis';

interface SubDecisionItem {
  kode: string;
  nama: string;
  bidangId: string;
  bidangNama: string;
  pengampuNames: string[];
  paguRenja: number;
  angkasTarget: number;
  realisasiAnggaran: number;
  capaianAnggaran: number | null;
  capaianKinerja: number | null;
  sisaPagu: number;
  quadrant: Exclude<QuadrantFilterType, 'all'>;
}

interface LevelRealisasiStat {
  avg: number | null;
  filled: number;
  total: number;
}

function isGajiSubkegiatan(kode: string, nama: string): boolean {
  const k = (kode || '').trim();
  const n = (nama || '').toLowerCase();
  return k === '5.03.01.2.02.0001' || n.includes('gaji dan tunjangan asn');
}

function formatCompactRupiah(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) {
    return `Rp ${(val / 1_000_000_000).toLocaleString('id-ID', {
      maximumFractionDigits: 2,
    })} M`;
  }
  if (abs >= 1_000_000) {
    return `Rp ${(val / 1_000_000).toLocaleString('id-ID', {
      maximumFractionDigits: 1,
    })} Jt`;
  }
  if (abs >= 1_000) {
    return `Rp ${(val / 1_000).toLocaleString('id-ID', {
      maximumFractionDigits: 0,
    })} Rb`;
  }
  return formatRupiah(val);
}

function getStatusBadgeClass(val: number | null): string {
  if (val === null) {
    return 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700';
  }
  if (val >= 90) {
    return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30';
  }
  if (val >= 70) {
    return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30';
  }
  return 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30';
}

const QUADRANT_META: Record<
  Exclude<QuadrantFilterType, 'all'>,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  optimal: {
    label: 'Optimal',
    badgeClass:
      'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-500',
  },
  efisien_spj_lambat: {
    label: 'Output Tinggi, Serapan Rendah',
    badgeClass:
      'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
    dotClass: 'bg-amber-500',
  },
  risiko_output: {
    label: 'Serapan Tinggi, Output Rendah',
    badgeClass:
      'bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/30',
    dotClass: 'bg-rose-500',
  },
  kritis: {
    label: 'Tertinggal',
    badgeClass:
      'bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border-zinc-300 dark:border-zinc-700',
    dotClass: 'bg-zinc-500',
  },
};

const cardMotion = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.28, ease: 'easeOut' as const },
};

const SvgDonutChart: React.FC<{
  segments: { value: number; color: string; label: string }[];
  centerPrimary: string;
  centerSecondary: string;
}> = ({ segments, centerPrimary, centerSecondary }) => {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let accumulatedAngle = 0;

  return (
    <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth="12"
          className="text-zinc-200 dark:text-zinc-800"
        />
        {total > 0 &&
          segments.map((seg, idx) => {
            if (seg.value <= 0) return null;
            const pct = seg.value / total;
            const dashLength = pct * circumference;
            const dashOffset = -accumulatedAngle * circumference;
            accumulatedAngle += pct;
            return (
              <motion.circle
                key={`${seg.label}-${idx}`}
                cx="50"
                cy="50"
                r={radius}
                fill="transparent"
                stroke={seg.color}
                strokeWidth="12"
                initial={{ strokeDasharray: `0 ${circumference}` }}
                animate={{ strokeDasharray: `${dashLength} ${circumference}` }}
                transition={{ duration: 0.6, delay: idx * 0.06, ease: 'easeOut' }}
                strokeDashoffset={dashOffset}
              />
            );
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-base font-mono font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums leading-none">
          {centerPrimary}
        </span>
        <span className="text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400 mt-1">
          {centerSecondary}
        </span>
      </div>
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({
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
  defaultTw = 1,
  onNavigateTab,
}) => {
  const [evalPeriod, setEvalPeriod] = useState<EvalPeriodType>(defaultTw);
  const [evalPeriodTouched, setEvalPeriodTouched] = useState<boolean>(false);

  React.useEffect(() => {
    if (!evalPeriodTouched) {
      setEvalPeriod(defaultTw);
    }
  }, [defaultTw, evalPeriodTouched]);
  const [bidangFilter, setBidangFilter] = useState<string>('all');
  const [quadrantFilter, setQuadrantFilter] =
    useState<QuadrantFilterType>('all');
  const [rekeningRankMode, setRekeningRankMode] = useState<
    'terbesar' | 'terkecil'
  >('terbesar');

  const kinerjaCollection = useMemo(
    () =>
      computeAllRealisasiRows({
        selectedYear,
        tahapan,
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
      tahapan,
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

  const anggaranCollection = useMemo(
    () =>
      aggregateRealisasiAnggaran({
        selectedYear,
        monthFilter: 'all',
        bidangFilter,
        bidangList,
        tahapan,
        programs,
        renjaState,
        angkasState,
        realisasiState,
      }),
    [
      selectedYear,
      bidangFilter,
      bidangList,
      tahapan,
      programs,
      renjaState,
      angkasState,
      realisasiState,
    ]
  );

  const analytics = useMemo(() => {
    const twIdx = evalPeriod - 1;
    const activeRenjaMap =
      tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;
    const activeAngkasMap =
      tahapan === 'Penetapan' ? angkasState.penetapan : angkasState.perubahan;

    const filterByBidang = <T extends { bidangId: string }>(rows: T[]): T[] =>
      bidangFilter === 'all'
        ? rows
        : rows.filter((r) =>
            matchesBidangFilter(r.bidangId, bidangFilter, bidangList)
          );

    const subKinerjaRows = filterByBidang(kinerjaCollection.subkegiatanRows);
    const kegKinerjaRows = filterByBidang(kinerjaCollection.kegiatanRows);
    const progKinerjaRows = filterByBidang(kinerjaCollection.programRows);
    const sasKinerjaRows = filterByBidang(kinerjaCollection.sasaranRows);
    const tujKinerjaRows = filterByBidang(kinerjaCollection.tujuanRows);

    const getRowCap = (r: ComputedRealisasiRow): number | null =>
      r.capSdTw[twIdx];

    const computeLevelStat = (
      rows: ComputedRealisasiRow[]
    ): LevelRealisasiStat => {
      let sum = 0;
      let filled = 0;
      rows.forEach((r) => {
        const c = getRowCap(r);
        if (c !== null) {
          sum += c;
          filled++;
        }
      });
      return {
        avg: filled > 0 ? roundClean(sum / filled) : null,
        filled,
        total: rows.length,
      };
    };

    const statTujuan = computeLevelStat(tujKinerjaRows);
    const statSasaran = computeLevelStat(sasKinerjaRows);
    const statProgram = computeLevelStat(progKinerjaRows);
    const statKegiatan = computeLevelStat(kegKinerjaRows);
    const statSubkegiatan = computeLevelStat(subKinerjaRows);

    const allFilteredIndicators = [
      ...tujKinerjaRows,
      ...sasKinerjaRows,
      ...progKinerjaRows,
      ...kegKinerjaRows,
      ...subKinerjaRows,
    ];

    let sumCapAll = 0;
    let countCapAll = 0;
    let tercapaiCount = 0;
    let waspadaCount = 0;
    let kritisCount = 0;
    let belumIsiCount = 0;

    allFilteredIndicators.forEach((r) => {
      const c = getRowCap(r);
      if (c === null) {
        belumIsiCount++;
      } else {
        sumCapAll += c;
        countCapAll++;
        if (c >= 100) tercapaiCount++;
        else if (c >= 70) waspadaCount++;
        else kritisCount++;
      }
    });

    const avgCapaianKinerja =
      countCapAll > 0 ? roundClean(sumCapAll / countCapAll) : null;

    // Keuangan & Keuangan Non Gaji
    const targetAngkasPeriod = anggaranCollection.summary.angkasSdTw[twIdx];
    const realisasiAnggaranPeriod =
      anggaranCollection.summary.realisasiSdTw[twIdx];
    const capaianAnggaranPeriod = anggaranCollection.summary.capSdTw[twIdx];

    let nonGajiTargetPeriod = 0;
    let nonGajiRealisasiPeriod = 0;
    let nonGajiPaguTahunan = 0;

    anggaranCollection.subkegiatanRows.forEach((row) => {
      if (isGajiSubkegiatan(row.kodeSubkegiatan, row.namaSubkegiatan)) return;
      nonGajiPaguTahunan += row.paguRenja;
      nonGajiTargetPeriod += row.angkasSdTw[twIdx];
      nonGajiRealisasiPeriod += row.realisasiSdTw[twIdx];
    });

    const capaianKeuanganNonGaji =
      nonGajiTargetPeriod > 0
        ? roundClean((nonGajiRealisasiPeriod / nonGajiTargetPeriod) * 100)
        : nonGajiPaguTahunan > 0
        ? roundClean((nonGajiRealisasiPeriod / nonGajiPaguTahunan) * 100)
        : null;

    // Deviasi Kinerja dan Keuangan (% Kinerja - % Keuangan)
    const deviasiKinerjaKeuangan =
      avgCapaianKinerja !== null && capaianAnggaranPeriod !== null
        ? roundClean(avgCapaianKinerja - capaianAnggaranPeriod)
        : null;

    const skorKeuangan =
      capaianAnggaranPeriod !== null
        ? convertKinerjaKeuanganScore(capaianAnggaranPeriod)
        : null;

    // Renstra comparison & Monthly Pagu vs Realisasi
    let totalRenstraSub = 0;
    let activeRenjaSub = 0;
    let totalPaguRenstraYear = 0;
    let unmappedPengampuCount = 0;
    let unsyncedAngkasCount = 0;
    const monthlyAngkas = Array<number>(12).fill(0);
    const subBidangLookup = new Map<string, string>();

    programs.forEach((prog) => {
      prog.indikatorList.forEach((ind) => {
        ind.kegiatans.forEach((keg) => {
          keg.subkegiatans.forEach((sub) => {
            const rKey = makeRenjaRecordKey(selectedYear, sub.kode);
            const rec = activeRenjaMap[rKey];
            const bId = rec?.bidangId || '';
            subBidangLookup.set(sub.kode, bId);
            if (!matchesBidangFilter(bId, bidangFilter, bidangList)) return;

            totalRenstraSub++;
            totalPaguRenstraYear += sub.pagu[selectedYear] || 0;

            const pagu = rec?.pagu || 0;
            const isSubActive =
              rec?.isActive !== undefined ? rec.isActive : pagu > 0;
            if (!isSubActive) return;

            activeRenjaSub++;
            const nips =
              rec?.pengampuNips && rec.pengampuNips.length > 0
                ? rec.pengampuNips
                : rec?.pengampuNip
                ? [rec.pengampuNip]
                : [];
            if (nips.length === 0) {
              unmappedPengampuCount++;
            }

            const angkasRec = activeAngkasMap[rKey];
            const angkasTotal = angkasRec?.total || 0;
            if (pagu !== angkasTotal) {
              unsyncedAngkasCount++;
            }
            if (angkasRec?.months && angkasRec.months.length === 12) {
              for (let m = 0; m < 12; m++) {
                monthlyAngkas[m] += angkasRec.months[m] || 0;
              }
            }
          });
        });
      });
    });

    const monthlyRealisasi = Array<number>(12).fill(0);
    Object.values(realisasiState.anggaranBulanan || {}).forEach((rec) => {
      if (rec.year !== selectedYear) return;
      rec.items.forEach((it) => {
        if (
          !matchesBidangFilter(
            subBidangLookup.get(it.kodeSubkegiatan) || '',
            bidangFilter,
            bidangList
          )
        ) {
          return;
        }
        if (it.month >= 1 && it.month <= 12) {
          monthlyRealisasi[it.month - 1] += it.nilaiRealisasi;
        }
      });
    });

    const monthlySeries = MONTH_NAMES_ID.map((m, idx) => ({
      month: m.value,
      short: m.short,
      label: m.label,
      angkas: monthlyAngkas[idx],
      realisasi: monthlyRealisasi[idx],
      cap:
        monthlyAngkas[idx] > 0
          ? roundClean((monthlyRealisasi[idx] / monthlyAngkas[idx]) * 100)
          : null,
    }));

    const selisihPaguRenstra =
      anggaranCollection.summary.totalPaguRenja - totalPaguRenstraYear;

    // Decision Matrix per Sub Kegiatan
    const angBySubKode = new Map(
      anggaranCollection.subkegiatanRows.map((r) => [r.kodeSubkegiatan, r])
    );

    const decisionItems: SubDecisionItem[] = subKinerjaRows.map((kRow) => {
      const aRow = angBySubKode.get(kRow.refId);
      const angTarget = aRow ? aRow.angkasSdTw[twIdx] : 0;
      const realAng = aRow ? aRow.realisasiSdTw[twIdx] : 0;
      const capAng = aRow ? aRow.capSdTw[twIdx] : null;
      const capKin = getRowCap(kRow);

      const kinOk = (capKin ?? 0) >= 85;
      const angOk = (capAng ?? 0) >= 85;
      let quadrant: Exclude<QuadrantFilterType, 'all'> = 'kritis';
      if (kinOk && angOk) quadrant = 'optimal';
      else if (kinOk && !angOk) quadrant = 'efisien_spj_lambat';
      else if (!kinOk && angOk) quadrant = 'risiko_output';

      return {
        kode: kRow.kode,
        nama: kRow.nama,
        bidangId: kRow.bidangId,
        bidangNama: kRow.bidangNama || 'Belum Ditentukan',
        pengampuNames: kRow.pengampuNames,
        paguRenja: kRow.paguTahunan,
        angkasTarget: angTarget,
        realisasiAnggaran: realAng,
        capaianAnggaran: capAng,
        capaianKinerja: capKin,
        sisaPagu: kRow.paguTahunan - (aRow?.realisasiTahunan || 0),
        quadrant,
      };
    });

    const quadrantCounts: Record<Exclude<QuadrantFilterType, 'all'>, number> = {
      optimal: 0,
      efisien_spj_lambat: 0,
      risiko_output: 0,
      kritis: 0,
    };
    decisionItems.forEach((d) => {
      quadrantCounts[d.quadrant]++;
    });

    const lowAbsorptionSubs = [...decisionItems]
      .filter((d) => d.paguRenja > 0)
      .sort(
        (a, b) =>
          (a.capaianAnggaran ?? -1) - (b.capaianAnggaran ?? -1) ||
          b.sisaPagu - a.sisaPagu
      )
      .slice(0, 5);

    const bidangStats = bidangList.map((bid) => {
      const bSubKin = kinerjaCollection.subkegiatanRows.filter((r) =>
        matchesBidangFilter(r.bidangId, bid.id, bidangList)
      );
      const bAllKin = [
        ...kinerjaCollection.tujuanRows,
        ...kinerjaCollection.sasaranRows,
        ...kinerjaCollection.programRows,
        ...kinerjaCollection.kegiatanRows,
        ...kinerjaCollection.subkegiatanRows,
      ].filter((r) => matchesBidangFilter(r.bidangId, bid.id, bidangList));

      let bSumCap = 0;
      let bCntCap = 0;
      bAllKin.forEach((r) => {
        const c = getRowCap(r);
        if (c !== null) {
          bSumCap += c;
          bCntCap++;
        }
      });

      let bAngkas = 0;
      let bRealisasi = 0;
      bSubKin.forEach((r) => {
        const aRow = angBySubKode.get(r.refId);
        if (aRow) {
          bAngkas += aRow.angkasSdTw[twIdx];
          bRealisasi += aRow.realisasiSdTw[twIdx];
        }
      });

      const bCapAngkas =
        bAngkas > 0 ? roundClean((bRealisasi / bAngkas) * 100) : null;
      const bAvgKin = bCntCap > 0 ? roundClean(bSumCap / bCntCap) : null;

      return {
        id: bid.id,
        nama: bid.singkatan,
        subCount: bSubKin.length,
        angkas: bAngkas,
        realisasi: bRealisasi,
        capAngkas: bCapAngkas,
        avgKinerja: bAvgKin,
      };
    });

    const quarterlyTrend = [0, 1, 2, 3].map((q) => {
      let qSumKin = 0;
      let qCntKin = 0;
      allFilteredIndicators.forEach((r) => {
        const c = r.capSdTw[q];
        if (c !== null) {
          qSumKin += c;
          qCntKin++;
        }
      });
      return {
        tw: q + 1,
        label: `TW ${['I', 'II', 'III', 'IV'][q]}`,
        angkasSd: anggaranCollection.summary.angkasSdTw[q],
        realisasiSd: anggaranCollection.summary.realisasiSdTw[q],
        capAnggaranSd: anggaranCollection.summary.capSdTw[q],
        avgKinerjaSd: qCntKin > 0 ? roundClean(qSumKin / qCntKin) : null,
      };
    });

    const sortedDescRek = [...anggaranCollection.rekeningSummaryRows].sort(
      (a, b) => b.totalRealisasi - a.totalRealisasi
    );
    const topRekening = sortedDescRek.slice(0, 6);
    const bottomRekening = [...anggaranCollection.rekeningSummaryRows]
      .sort((a, b) => a.totalRealisasi - b.totalRealisasi)
      .slice(0, 6);

    const pengampuMap = new Map<
      string,
      { nama: string; count: number; filled: number; sumCap: number }
    >();
    allFilteredIndicators.forEach((r) => {
      const c = getRowCap(r);
      r.pengampuNames.forEach((pName) => {
        const cur = pengampuMap.get(pName) || {
          nama: pName,
          count: 0,
          filled: 0,
          sumCap: 0,
        };
        cur.count++;
        if (c !== null) {
          cur.filled++;
          cur.sumCap += c;
        }
        pengampuMap.set(pName, cur);
      });
    });

    const pengampuStats = Array.from(pengampuMap.values())
      .map((p) => ({
        ...p,
        avgCap: p.filled > 0 ? roundClean(p.sumCap / p.filled) : null,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      statTujuan,
      statSasaran,
      statProgram,
      statKegiatan,
      statSubkegiatan,
      avgCapaianKinerja,
      tercapaiCount,
      waspadaCount,
      kritisCount,
      belumIsiCount,
      targetAngkasPeriod,
      realisasiAnggaranPeriod,
      capaianAnggaranPeriod,
      nonGajiTargetPeriod,
      nonGajiRealisasiPeriod,
      capaianKeuanganNonGaji,
      deviasiKinerjaKeuangan,
      skorKeuangan,
      selisihPaguRenstra,
      unmappedPengampuCount,
      unsyncedAngkasCount,
      monthlySeries,
      decisionItems,
      quadrantCounts,
      lowAbsorptionSubs,
      bidangStats,
      quarterlyTrend,
      topRekening,
      bottomRekening,
      pengampuStats,
    };
  }, [
    evalPeriod,
    bidangFilter,
    tahapan,
    selectedYear,
    programs,
    renjaState,
    angkasState,
    realisasiState,
    kinerjaCollection,
    anggaranCollection,
    bidangList,
  ]);

  const filteredDecisionItems = useMemo(
    () =>
      quadrantFilter === 'all'
        ? analytics.decisionItems
        : analytics.decisionItems.filter((d) => d.quadrant === quadrantFilter),
    [analytics.decisionItems, quadrantFilter]
  );

  const decisionAccessors = useMemo(
    () => ({
      sub: (item: SubDecisionItem) => `${item.kode} ${item.nama}`,
      bidang: (item: SubDecisionItem) => item.bidangNama,
      realisasi: (item: SubDecisionItem) => item.realisasiAnggaran,
      paguPct: (item: SubDecisionItem) => item.capaianAnggaran,
      kinerjaPct: (item: SubDecisionItem) => item.capaianKinerja,
      quadrant: (item: SubDecisionItem) => QUADRANT_META[item.quadrant].label,
    }),
    []
  );
  const decisionSort = useTableSort(filteredDecisionItems, decisionAccessors);

  const periodLabel = `s.d. TW ${['I', 'II', 'III', 'IV'][evalPeriod - 1]}`;

  const maxMonthlyVal = Math.max(
    1,
    ...analytics.monthlySeries.map((m) => Math.max(m.angkas, m.realisasi))
  );

  const displayedRekening =
    rekeningRankMode === 'terbesar'
      ? analytics.topRekening
      : analytics.bottomRekening;
  const maxRekVal = Math.max(
    1,
    ...analytics.topRekening.map((r) => r.totalRealisasi)
  );

  const levelCards: {
    label: string;
    stat: LevelRealisasiStat;
    accent: string;
  }[] = [
    {
      label: 'Realisasi Indikator Tujuan',
      stat: analytics.statTujuan,
      accent: 'bg-amber-600',
    },
    {
      label: 'Realisasi Indikator Sasaran',
      stat: analytics.statSasaran,
      accent: 'bg-amber-500',
    },
    {
      label: 'Realisasi Indikator Program',
      stat: analytics.statProgram,
      accent: 'bg-emerald-600',
    },
    {
      label: 'Realisasi Indikator Kegiatan',
      stat: analytics.statKegiatan,
      accent: 'bg-emerald-500',
    },
    {
      label: 'Realisasi Indikator Sub Kegiatan',
      stat: analytics.statSubkegiatan,
      accent: 'bg-teal-600',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Toolbar Filter Ringkas */}
      <motion.div
        {...cardMotion}
        className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5">
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 font-mono text-xs font-bold">
            {tahapan} {selectedYear}
          </span>
          <h2 className="text-sm sm:text-base font-extrabold text-zinc-900 dark:text-zinc-100">
            Dashboard &amp; Statistik ({periodLabel})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Tahapan Dokumen"
            className="inline-flex items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800"
          >
            <button
              type="button"
              aria-pressed={tahapan === 'Penetapan'}
              onClick={() => onChangeTahapan('Penetapan')}
              className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                tahapan === 'Penetapan'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-zinc-700 dark:text-zinc-300'
              }`}
            >
              Penetapan
            </button>
            <button
              type="button"
              aria-pressed={tahapan === 'Perubahan'}
              onClick={() => onChangeTahapan('Perubahan')}
              className={`min-h-8 px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                tahapan === 'Perubahan'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-zinc-700 dark:text-zinc-300'
              }`}
            >
              Perubahan
            </button>
          </div>

          <select
            aria-label="Periode Evaluasi"
            value={String(evalPeriod)}
            onChange={(e) => {
              setEvalPeriodTouched(true);
              setEvalPeriod(Number(e.target.value) as 1 | 2 | 3 | 4);
            }}
            className="min-h-9 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
          >
            <option value="1">s.d. TW I</option>
            <option value="2">s.d. TW II</option>
            <option value="3">s.d. TW III</option>
            <option value="4">s.d. TW IV</option>
          </select>

          <select
            aria-label="Filter Bidang atau Sub Bagian"
            value={bidangFilter}
            onChange={(e) => setBidangFilter(e.target.value)}
            className="min-h-9 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
          >
            <option value="all">Semua Bidang / Sub Bagian</option>
            {bidangList.map((bid) => (
              <option key={bid.id} value={bid.id}>
                {bid.singkatan}
              </option>
            ))}
          </select>
        </div>
      </motion.div>

      {/* 1. REALISASI INDIKATOR PER LEVEL (Tujuan, Sasaran, Program, Kegiatan, Sub Kegiatan) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        {levelCards.map((card, i) => {
          const pct = Math.min(100, Math.max(0, card.stat.avg ?? 0));
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: i * 0.04 }}
              whileHover={{ y: -2 }}
              className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 leading-snug">
                  {card.label}
                </span>
                <Target
                  className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl sm:text-2xl font-mono font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums">
                  {card.stat.avg !== null ? `${card.stat.avg}%` : '-'}
                </span>
                <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 tabular-nums">
                  {card.stat.filled}/{card.stat.total}
                </span>
              </div>

              <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <motion.div
                  className={`h-full rounded-full ${card.accent}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.6, delay: 0.1 + i * 0.04 }}
                />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* 2. REALISASI KEUANGAN, KEUANGAN NON GAJI, DAN DEVIASI KINERJA & KEUANGAN */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Realisasi Keuangan */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
          whileHover={{ y: -2 }}
          className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-2.5"
        >
          <div className="flex items-center justify-between text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
            <span>Realisasi Keuangan</span>
            <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-mono font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {analytics.capaianAnggaranPeriod !== null
                ? `${analytics.capaianAnggaranPeriod}%`
                : '-'}
            </span>
            <span className="text-xs font-mono font-bold text-zinc-800 dark:text-zinc-200 tabular-nums">
              {formatCompactRupiah(analytics.realisasiAnggaranPeriod)}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
            <motion.div
              className="h-full bg-emerald-600 rounded-full"
              initial={{ width: 0 }}
              animate={{
                width: `${Math.min(
                  100,
                  Math.max(0, analytics.capaianAnggaranPeriod ?? 0)
                )}%`,
              }}
              transition={{ duration: 0.65 }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
            <span>Pagu: {formatCompactRupiah(analytics.targetAngkasPeriod)}</span>
            <span>Skor: {analytics.skorKeuangan !== null ? `${analytics.skorKeuangan}%` : '-'}</span>
          </div>
        </motion.div>

        {/* Realisasi Keuangan Non Gaji */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          whileHover={{ y: -2 }}
          className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-2.5"
        >
          <div className="flex items-center justify-between text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
            <span>Realisasi Keuangan Non Gaji</span>
            <Activity className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-mono font-extrabold text-amber-700 dark:text-amber-400 tabular-nums">
              {analytics.capaianKeuanganNonGaji !== null
                ? `${analytics.capaianKeuanganNonGaji}%`
                : '-'}
            </span>
            <span className="text-xs font-mono font-bold text-zinc-800 dark:text-zinc-200 tabular-nums">
              {formatCompactRupiah(analytics.nonGajiRealisasiPeriod)}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
            <motion.div
              className="h-full bg-amber-600 rounded-full"
              initial={{ width: 0 }}
              animate={{
                width: `${Math.min(
                  100,
                  Math.max(0, analytics.capaianKeuanganNonGaji ?? 0)
                )}%`,
              }}
              transition={{ duration: 0.65 }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
            <span>
              Pagu Non Gaji: {formatCompactRupiah(analytics.nonGajiTargetPeriod)}
            </span>
            <span>Tanpa Gaji ASN</span>
          </div>
        </motion.div>

        {/* Deviasi Kinerja dan Keuangan */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.25 }}
          whileHover={{ y: -2 }}
          className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-2.5"
        >
          <div className="flex items-center justify-between text-[11px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
            <span>Deviasi Kinerja &amp; Keuangan</span>
            <Scale className="w-4 h-4 text-zinc-600 dark:text-zinc-400" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span
              className={`text-2xl font-mono font-extrabold tabular-nums ${
                analytics.deviasiKinerjaKeuangan === null
                  ? 'text-zinc-600 dark:text-zinc-400'
                  : Math.abs(analytics.deviasiKinerjaKeuangan) <= 10
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : analytics.deviasiKinerjaKeuangan > 10
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {analytics.deviasiKinerjaKeuangan !== null
                ? `${analytics.deviasiKinerjaKeuangan > 0 ? '+' : ''}${
                    analytics.deviasiKinerjaKeuangan
                  }%`
                : '-'}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-stone-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200">
              {analytics.deviasiKinerjaKeuangan === null
                ? 'Belum Ada Data'
                : Math.abs(analytics.deviasiKinerjaKeuangan) <= 10
                ? 'Selaras'
                : analytics.deviasiKinerjaKeuangan > 10
                ? 'Kinerja > Keuangan'
                : 'Keuangan > Kinerja'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-600 dark:text-zinc-400 pt-1.5 border-t border-zinc-200/80 dark:border-zinc-800">
            <span>
              Kinerja:{' '}
              <strong className="text-zinc-900 dark:text-zinc-100">
                {analytics.avgCapaianKinerja !== null
                  ? `${analytics.avgCapaianKinerja}%`
                  : '-'}
              </strong>
            </span>
            <span>
              Keuangan:{' '}
              <strong className="text-zinc-900 dark:text-zinc-100">
                {analytics.capaianAnggaranPeriod !== null
                  ? `${analytics.capaianAnggaranPeriod}%`
                  : '-'}
              </strong>
            </span>
          </div>
        </motion.div>
      </div>

      {/* 3. BARIS INDIKATOR TINDAK LANJUT CEPAT */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <button
          type="button"
          onClick={() => onNavigateTab('renja')}
          className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-amber-500/50 flex items-center justify-between gap-2 text-left transition-colors"
        >
          <div>
            <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
              Sub Tanpa Pengampu
            </div>
            <div className="text-sm font-mono font-extrabold text-zinc-900 dark:text-zinc-100 mt-0.5">
              {analytics.unmappedPengampuCount} Sub Kegiatan
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('angkas')}
          className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-amber-500/50 flex items-center justify-between gap-2 text-left transition-colors"
        >
          <div>
            <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
              Selisih Pagu Bulanan
            </div>
            <div className="text-sm font-mono font-extrabold text-zinc-900 dark:text-zinc-100 mt-0.5">
              {analytics.unsyncedAngkasCount} Sub Kegiatan
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('realisasi_kinerja')}
          className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-amber-500/50 flex items-center justify-between gap-2 text-left transition-colors"
        >
          <div>
            <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
              Indikator Kritis (&lt;70%)
            </div>
            <div className="text-sm font-mono font-extrabold text-rose-600 dark:text-rose-400 mt-0.5">
              {analytics.kritisCount} Indikator
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('renstra')}
          className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-amber-500/50 flex items-center justify-between gap-2 text-left transition-colors"
        >
          <div>
            <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
              Selisih Pagu vs Renstra
            </div>
            <div
              className={`text-sm font-mono font-extrabold mt-0.5 ${
                analytics.selisihPaguRenstra >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {analytics.selisihPaguRenstra > 0
                ? `+${formatCompactRupiah(analytics.selisihPaguRenstra)}`
                : formatCompactRupiah(analytics.selisihPaguRenstra)}
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* 4. DIAGRAM DONUT & DIAGRAM BULANAN */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <motion.div
          {...cardMotion}
          className="xl:col-span-5 p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold uppercase text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <PieChart className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              <span>Distribusi Capaian Kinerja &amp; Serapan</span>
            </h3>
            <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
              {periodLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="flex items-center gap-3">
              <SvgDonutChart
                centerPrimary={
                  analytics.avgCapaianKinerja !== null
                    ? `${analytics.avgCapaianKinerja}%`
                    : '-'
                }
                centerSecondary="Kinerja"
                segments={[
                  { value: analytics.tercapaiCount, color: '#10b981', label: 'Tercapai' },
                  { value: analytics.waspadaCount, color: '#d97706', label: 'Waspada' },
                  { value: analytics.kritisCount, color: '#e11d48', label: 'Kritis' },
                  { value: analytics.belumIsiCount, color: '#71717a', label: 'Kosong' },
                ]}
              />
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 shrink-0" />
                  <span className="text-zinc-600 dark:text-zinc-400">Tercapai:</span>
                  <strong className="font-mono">{analytics.tercapaiCount}</strong>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 shrink-0" />
                  <span className="text-zinc-600 dark:text-zinc-400">Waspada:</span>
                  <strong className="font-mono">{analytics.waspadaCount}</strong>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-rose-600 shrink-0" />
                  <span className="text-zinc-600 dark:text-zinc-400">Kritis:</span>
                  <strong className="font-mono">{analytics.kritisCount}</strong>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-zinc-500 shrink-0" />
                  <span className="text-zinc-600 dark:text-zinc-400">Kosong:</span>
                  <strong className="font-mono">{analytics.belumIsiCount}</strong>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <SvgDonutChart
                centerPrimary={
                  anggaranCollection.summary.persenSerapanPagu !== null
                    ? `${anggaranCollection.summary.persenSerapanPagu}%`
                    : '0%'
                }
                centerSecondary="Serapan"
                segments={[
                  {
                    value: anggaranCollection.summary.totalRealisasiTahunan,
                    color: '#059669',
                    label: 'Terealisasi',
                  },
                  {
                    value: Math.max(0, anggaranCollection.summary.sisaPagu),
                    color: '#a1a1aa',
                    label: 'Sisa Pagu',
                  },
                ]}
              />
              <div className="space-y-1.5 text-xs min-w-0">
                <div>
                  <div className="text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                    Realisasi
                  </div>
                  <div className="font-mono font-bold text-emerald-700 dark:text-emerald-400 truncate">
                    {formatCompactRupiah(
                      anggaranCollection.summary.totalRealisasiTahunan
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-400">
                    Sisa Pagu
                  </div>
                  <div className="font-mono font-bold text-zinc-800 dark:text-zinc-200 truncate">
                    {formatCompactRupiah(anggaranCollection.summary.sisaPagu)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          {...cardMotion}
          className="xl:col-span-7 p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-bold uppercase text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span>Diagram Pagu vs Realisasi Belanja Bulanan ({selectedYear})</span>
            </h3>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-zinc-300 dark:bg-zinc-700" />
                <span>Target Pagu</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
                <span>Realisasi Belanja</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-1.5 items-end h-36 pt-4 px-1 border-b border-zinc-200 dark:border-zinc-800">
            {analytics.monthlySeries.map((m, idx) => {
              const angH = Math.round((m.angkas / maxMonthlyVal) * 100);
              const realH = Math.round((m.realisasi / maxMonthlyVal) * 100);
              return (
                <div
                  key={m.month}
                  title={`${m.label}: Realisasi ${formatRupiah(m.realisasi)} / Pagu ${formatRupiah(m.angkas)}`}
                  className="flex flex-col items-center h-full justify-end"
                >
                  <div className="w-full flex items-end justify-center gap-0.5 h-28">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{
                        height: `${Math.max(angH, m.angkas > 0 ? 4 : 0)}%`,
                      }}
                      transition={{ duration: 0.5, delay: idx * 0.025 }}
                      className="w-2.5 sm:w-3 bg-zinc-300 dark:bg-zinc-700 rounded-t-xs"
                    />
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{
                        height: `${Math.max(realH, m.realisasi > 0 ? 4 : 0)}%`,
                      }}
                      transition={{ duration: 0.5, delay: 0.08 + idx * 0.025 }}
                      className="w-2.5 sm:w-3 bg-emerald-600 dark:bg-emerald-500 rounded-t-xs"
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-12 gap-1.5 text-center text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
            {analytics.monthlySeries.map((m) => (
              <div key={m.month} className="truncate">
                {m.short}
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* 5. PERBANDINGAN BIDANG & TREN TRIWULAN */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <motion.div
          {...cardMotion}
          className="xl:col-span-7 p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-bold uppercase text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              <span>Perbandingan Capaian per Bidang / Sub Bagian ({periodLabel})</span>
            </h3>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-600" />
                <span>% Kinerja</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
                <span>% Pagu</span>
              </span>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            {analytics.bidangStats.map((b, i) => {
              const kinW = Math.min(100, Math.max(0, b.avgKinerja ?? 0));
              const angW = Math.min(100, Math.max(0, b.capAngkas ?? 0));
              return (
                <div
                  key={b.id}
                  className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-950/50 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-zinc-900 dark:text-zinc-100">
                        {b.nama}
                      </span>
                      <span className="text-[11px] text-zinc-600 dark:text-zinc-400 ml-2">
                        ({b.subCount} Sub · {formatCompactRupiah(b.realisasi)} /{' '}
                        {formatCompactRupiah(b.angkas)})
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="text-amber-700 dark:text-amber-400 font-bold">
                        Kinerja: {b.avgKinerja !== null ? `${b.avgKinerja}%` : '-'}
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                        Pagu: {b.capAngkas !== null ? `${b.capAngkas}%` : '-'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                      <motion.div
                        className="h-full bg-amber-600 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${kinW}%` }}
                        transition={{ duration: 0.55, delay: i * 0.05 }}
                      />
                    </div>
                    <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                      <motion.div
                        className="h-full bg-emerald-600 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${angW}%` }}
                        transition={{ duration: 0.55, delay: 0.08 + i * 0.05 }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        <motion.div
          {...cardMotion}
          className="xl:col-span-5 p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold uppercase text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span>Diagram Capaian Kumulatif TW I - IV</span>
            </h3>
            <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
              Target 100%
            </span>
          </div>

          <div className="grid grid-cols-4 gap-3 items-end h-44 pt-4 px-2 border-b border-zinc-200 dark:border-zinc-800">
            {analytics.quarterlyTrend.map((qt, idx) => {
              const kinH = Math.min(100, Math.max(0, qt.avgKinerjaSd ?? 0));
              const angH = Math.min(100, Math.max(0, qt.capAnggaranSd ?? 0));
              return (
                <div
                  key={qt.tw}
                  className="flex flex-col items-center h-full justify-end space-y-1.5"
                >
                  <div className="w-full flex items-end justify-center gap-2 h-32">
                    <div className="flex flex-col items-center h-full justify-end w-6">
                      <span className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400 mb-1">
                        {qt.avgKinerjaSd !== null ? `${qt.avgKinerjaSd}%` : '-'}
                      </span>
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{
                          height: `${Math.max(kinH, qt.avgKinerjaSd ? 6 : 0)}%`,
                        }}
                        transition={{ duration: 0.55, delay: idx * 0.06 }}
                        className="w-full bg-amber-600 dark:bg-amber-500 rounded-t-md"
                      />
                    </div>
                    <div className="flex flex-col items-center h-full justify-end w-6">
                      <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 mb-1">
                        {qt.capAnggaranSd !== null ? `${qt.capAnggaranSd}%` : '-'}
                      </span>
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{
                          height: `${Math.max(angH, qt.capAnggaranSd ? 6 : 0)}%`,
                        }}
                        transition={{ duration: 0.55, delay: 0.1 + idx * 0.06 }}
                        className="w-full bg-emerald-600 dark:bg-emerald-500 rounded-t-md"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-4 gap-3 text-center text-xs font-mono">
            {analytics.quarterlyTrend.map((qt) => (
              <div key={qt.tw}>
                <div className="font-bold text-zinc-900 dark:text-zinc-100">
                  s.d. {qt.label}
                </div>
                <div className="text-[10px] text-zinc-600 dark:text-zinc-400 truncate">
                  {formatCompactRupiah(qt.realisasiSd)}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* 6. KOMPONEN REKENING BELANJA & SUB KEGIATAN SERAPAN TERENDAH */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <motion.div
          {...cardMotion}
          className="xl:col-span-6 p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-bold uppercase text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span>Komponen Rekening Belanja ({selectedYear})</span>
            </h3>

            <div className="inline-flex items-center gap-1 bg-stone-100 dark:bg-zinc-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setRekeningRankMode('terbesar')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  rekeningRankMode === 'terbesar'
                    ? 'bg-emerald-700 text-white'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                Serapan Terbesar
              </button>
              <button
                type="button"
                onClick={() => setRekeningRankMode('terkecil')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  rekeningRankMode === 'terkecil'
                    ? 'bg-amber-700 text-white'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                Serapan Terkecil
              </button>
            </div>
          </div>

          {displayedRekening.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-600 dark:text-zinc-400">
              Belum ada data realisasi belanja pada tahun {selectedYear}.
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              {displayedRekening.map((rek) => {
                const barW = Math.max(
                  3,
                  Math.round((rek.totalRealisasi / maxRekVal) * 100)
                );
                return (
                  <div
                    key={rek.kodeRekening}
                    className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-950/50 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                          {rek.kodeRekening} · {rek.docCount} trx
                        </div>
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {rek.namaRekening}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">
                          {formatRupiah(rek.totalRealisasi)}
                        </div>
                        <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                          {rek.sharePersen !== null ? `${rek.sharePersen}%` : '-'}
                        </div>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${barW}%` }}
                        transition={{ duration: 0.45 }}
                        className={`h-full rounded-full ${
                          rekeningRankMode === 'terbesar'
                            ? 'bg-emerald-600'
                            : 'bg-amber-600'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>

        <motion.div
          {...cardMotion}
          className="xl:col-span-6 p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-bold uppercase text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <TrendingDown className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
              <span>Sub Kegiatan Serapan Anggaran Terendah ({periodLabel})</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('realisasi_kinerja')}
              className="text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline"
            >
              Detail
            </button>
          </div>

          {analytics.lowAbsorptionSubs.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-600 dark:text-zinc-400">
              Belum ada Sub Kegiatan berpagu aktif.
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              {analytics.lowAbsorptionSubs.map((sub) => {
                const pct = Math.min(
                  100,
                  Math.max(0, sub.capaianAnggaran ?? 0)
                );
                return (
                  <div
                    key={sub.kode}
                    className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-950/50 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                          {sub.kode} · {sub.bidangNama}
                        </div>
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {sub.nama}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-bold ${getStatusBadgeClass(
                            sub.capaianAnggaran
                          )}`}
                        >
                          {sub.capaianAnggaran !== null
                            ? `${sub.capaianAnggaran}%`
                            : '0%'}
                        </span>
                        <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 mt-0.5">
                          Sisa: {formatCompactRupiah(sub.sisaPagu)}
                        </div>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(pct, 2)}%` }}
                        transition={{ duration: 0.45 }}
                        className="h-full bg-rose-600 rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      </div>

      {/* 7. MATRIKS KUADRAN & BEBAN PENGAMPU */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <motion.div
          {...cardMotion}
          className="xl:col-span-8 p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-bold uppercase text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              <span>Kuadran Kinerja vs Anggaran Sub Kegiatan ({periodLabel})</span>
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setQuadrantFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  quadrantFilter === 'all'
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'bg-stone-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                Semua ({analytics.decisionItems.length})
              </button>
              {(
                [
                  'optimal',
                  'efisien_spj_lambat',
                  'risiko_output',
                  'kritis',
                ] as const
              ).map((qKey) => {
                const meta = QUADRANT_META[qKey];
                const count = analytics.quadrantCounts[qKey];
                const isSelected = quadrantFilter === qKey;
                return (
                  <button
                    key={qKey}
                    type="button"
                    onClick={() =>
                      setQuadrantFilter(isSelected ? 'all' : qKey)
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 border transition-colors ${
                      isSelected
                        ? meta.badgeClass
                        : 'bg-stone-50 dark:bg-zinc-800/60 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />
                    <span>
                      {meta.label} ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-mono uppercase text-zinc-700 dark:text-zinc-300">
                  <tr>
                    <SortableTh label="Sub Kegiatan" sortKey="sub" activeKey={decisionSort.sortKey} sortDir={decisionSort.sortDir} onSort={decisionSort.toggleSort} className="px-3 py-2.5 min-w-[220px]" />
                    <SortableTh label="Bidang" sortKey="bidang" activeKey={decisionSort.sortKey} sortDir={decisionSort.sortDir} onSort={decisionSort.toggleSort} className="px-3 py-2.5" />
                    <SortableTh label="Realisasi" sortKey="realisasi" activeKey={decisionSort.sortKey} sortDir={decisionSort.sortDir} onSort={decisionSort.toggleSort} align="right" className="px-3 py-2.5 text-right" />
                    <SortableTh label="% Pagu" sortKey="paguPct" activeKey={decisionSort.sortKey} sortDir={decisionSort.sortDir} onSort={decisionSort.toggleSort} align="right" className="px-3 py-2.5 text-right" />
                    <SortableTh label="% Kinerja" sortKey="kinerjaPct" activeKey={decisionSort.sortKey} sortDir={decisionSort.sortDir} onSort={decisionSort.toggleSort} align="right" className="px-3 py-2.5 text-right" />
                    <SortableTh label="Kuadran" sortKey="quadrant" activeKey={decisionSort.sortKey} sortDir={decisionSort.sortDir} onSort={decisionSort.toggleSort} className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {decisionSort.sortedRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-zinc-600 dark:text-zinc-400"
                      >
                        Tidak ada Sub Kegiatan pada kuadran ini.
                      </td>
                    </tr>
                  ) : (
                    decisionSort.sortedRows.map((item) => {
                      const qMeta = QUADRANT_META[item.quadrant];
                      return (
                        <tr
                          key={item.kode}
                          className="hover:bg-stone-50/80 dark:hover:bg-zinc-800/40"
                        >
                          <td className="px-3 py-2">
                            <div className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                              {item.kode}
                            </div>
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {item.nama}
                            </div>
                          </td>
                          <td className="px-3 py-2 font-semibold text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                            {item.bidangNama}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold tabular-nums whitespace-nowrap text-emerald-700 dark:text-emerald-400">
                            {formatCompactRupiah(item.realisasiAnggaran)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${getStatusBadgeClass(
                                item.capaianAnggaran
                              )}`}
                            >
                              {item.capaianAnggaran !== null
                                ? `${item.capaianAnggaran}%`
                                : '-'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${getStatusBadgeClass(
                                item.capaianKinerja
                              )}`}
                            >
                              {item.capaianKinerja !== null
                                ? `${item.capaianKinerja}%`
                                : '-'}
                            </span>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${qMeta.badgeClass}`}
                            >
                              {qMeta.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>

        <motion.div
          {...cardMotion}
          className="xl:col-span-4 p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold uppercase text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              <span>Kinerja Pegawai Pengampu</span>
            </h3>
            <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
              Top 6 Beban
            </span>
          </div>

          {analytics.pengampuStats.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-600 dark:text-zinc-400">
              Belum ada pengampu ditetapkan.
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              {analytics.pengampuStats.map((p) => (
                <div
                  key={p.nama}
                  className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-950/50 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {p.nama}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                      {p.filled}/{p.count} indikator terisi
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-bold shrink-0 ${getStatusBadgeClass(
                      p.avgCap
                    )}`}
                  >
                    {p.avgCap !== null ? `${p.avgCap}%` : '-'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};
