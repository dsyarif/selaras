/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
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
import { formatRupiahPk } from '../utils/dokumenPkData';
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
  renderCoverLinesSvg,
  resolveEffectiveLkjNarrative,
  SKALA_ORDINAL_ROWS,
} from '../utils/dokumenLkjData';
import {
  buildLkjFrontMatterLists,
  downloadDokumenLkjDocx,
  printDokumenLkjPdf,
} from '../utils/dokumenLkjDocx';
import { SearchablePegawaiSelect } from './SearchablePegawaiSelect';
import { A4SheetViewport } from './A4SheetViewport';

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
  onSaveLkjNarrative: (record: LkjNarrativeRecord) => void;
  lockedPegawai?: MasterPegawai;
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
  onSaveLkjNarrative,
  lockedPegawai,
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

  const [tanggalIso, setTanggalIso] = useState<string>(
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
  const coverLinesSvg = useMemo(() => renderCoverLinesSvg().svg, []);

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
    setTanggalIso(
      ownNarrative?.tanggalIso ||
        `${selectedYear}-${LKJ_PERIODE_META[periode].defaultTanggalSuffix}`
    );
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
      updatedAt: new Date().toISOString(),
    });
    setSaveToast(
      `Narasi LKj ${LKJ_PERIODE_META[periode].label} ${selectedYear} berhasil disimpan.`
    );
    window.setTimeout(() => setSaveToast(''), 4000);
  };

  const handleDownloadWord = async () => {
    if (!lkjModel) return;
    setIsDownloadingDocx(true);
    try {
      await downloadDokumenLkjDocx(lkjModel);
    } finally {
      setIsDownloadingDocx(false);
    }
  };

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
  const bab1TitleOnly = lkjModel.isStruktural
    ? 'Tugas Pokok dan Fungsi Jabatan'
    : 'Tugas Pokok';
  const pkLabel = lkjModel.pkPhrase;
  const pkSentenceStart =
    lkjModel.tahapan === 'Perubahan'
      ? 'Perjanjian kinerja perubahan'
      : 'Perjanjian kinerja';
  const [coverLineOpd, coverLineKota, coverLineTahun] =
    lkjModel.coverBottomLines;
  const frontMatter = buildLkjFrontMatterLists(lkjModel);
  const cambriaStyle: React.CSSProperties = {
    fontFamily: 'Cambria, Georgia, "Times New Roman", serif',
  };
  // A4 Portrait (210x297mm = 794x1123px), top/bottom margin 3cm (113px), left/right margin 2.3cm (87px).
  const sheetClass =
    'px-[87px] pt-[113px] pb-[48px] text-[12pt] leading-[1.65] flex flex-col justify-between';
  const leaderDots = '.'.repeat(180);

  const renderTocItem = (
    item: (typeof frontMatter.daftarIsi)[number],
    idx: number
  ) => {
    if (item.prefix) {
      return (
        <div key={idx} className="flex items-start text-[12pt] leading-[1.65]">
          <span className="w-[84px] shrink-0">{item.prefix}</span>
          <div className="relative flex-1 overflow-hidden pr-9">
            <span className="bg-white pr-1 relative z-10">{item.title}</span>
            <span
              aria-hidden="true"
              className="absolute whitespace-nowrap pl-1 tracking-[2px] text-zinc-800 select-none z-0"
            >
              {leaderDots}
            </span>
            <span className="absolute right-0 bottom-0 bg-white pl-1.5 z-10 tabular-nums">
              {item.page}
            </span>
          </div>
        </div>
      );
    }

    return (
      <div
        key={idx}
        className={`flex items-start text-[12pt] leading-[1.65] ${
          item.isMain ? 'font-bold' : 'pl-7'
        }`}
      >
        <div className="relative flex-1 overflow-hidden pr-9">
          <span className="bg-white pr-1 relative z-10">{item.title}</span>
          <span
            aria-hidden="true"
            className="absolute whitespace-nowrap pl-1 tracking-[2px] font-normal text-zinc-800 select-none z-0"
          >
            {leaderDots}
          </span>
          <span className="absolute right-0 bottom-0 bg-white pl-1.5 z-10 tabular-nums">
            {item.page}
          </span>
        </div>
      </div>
    );
  };

  const renderStackedFraction = (
    numerator: string,
    denominator: string,
    italic = false
  ) => (
    <span
      className={`inline-flex flex-col items-center align-middle mx-1.5 text-[10pt] leading-[1.15] ${
        italic ? 'italic' : ''
      }`}
    >
      <span className="border-b border-black px-1.5 pb-0.5">{numerator}</span>
      <span className="px-1.5 pt-0.5">{denominator}</span>
    </span>
  );

  // 3-row table keeps left and right names horizontally aligned regardless of jabatan wrapping.
  const renderAlignedSignatureBlock = (includeLeftParty: boolean) => (
    <table
      className={`w-full border-collapse ${
        lkjModel.ttdAlign === 'left' ? 'text-left' : 'text-center'
      } text-[12pt] leading-snug mt-6`}
    >
      <tbody>
        <tr className="align-top">
          <td className="w-1/2 px-3 align-top">
            {includeLeftParty && (
              <>
                <div>Mengetahui,</div>
                <div className="font-bold">{lkjModel.pihakKedua.jabatan}</div>
              </>
            )}
          </td>
          <td className="w-1/2 px-3 align-top">
            <div>
              {lkjModel.kota}, {lkjModel.tanggalFormatted}
            </div>
            <div className="font-bold">{lkjModel.pihakPertama.jabatan}</div>
          </td>
        </tr>
        <tr>
          <td className="w-1/2 h-28 px-3 align-middle">
            {includeLeftParty && lkjModel.includeAnchor && (
              <span className="inline-block font-mono text-xs px-2 py-0.5 rounded bg-amber-50 border border-dashed border-amber-400 text-zinc-900">
                {lkjModel.anchorPihakKedua}
              </span>
            )}
          </td>
          <td className="w-1/2 h-28 px-3 align-middle">
            {lkjModel.includeAnchor && (
              <span className="inline-block font-mono text-xs px-2 py-0.5 rounded bg-amber-50 border border-dashed border-amber-400 text-zinc-900">
                {lkjModel.anchorPihakPertama}
              </span>
            )}
          </td>
        </tr>
        <tr className="align-top">
          <td className="w-1/2 px-3 align-top">
            {includeLeftParty && (
              <>
                <div className="font-bold underline">
                  {lkjModel.pihakKedua.nama}
                </div>
                {!lkjModel.pihakKedua.isWaliKota && lkjModel.pihakKedua.nip && (
                  <div className="text-[11pt]">
                    NIP. {lkjModel.pihakKedua.nip}
                  </div>
                )}
              </>
            )}
          </td>
          <td className="w-1/2 px-3 align-top">
            <div className="font-bold underline">
              {lkjModel.pihakPertama.nama}
            </div>
            {!includeLeftParty && lkjModel.pihakPertama.pangkatGolongan && (
              <div className="text-[11pt]">
                {lkjModel.pihakPertama.pangkatGolongan}
              </div>
            )}
            {lkjModel.pihakPertama.nip && (
              <div className="text-[11pt]">NIP. {lkjModel.pihakPertama.nip}</div>
            )}
          </td>
        </tr>
      </tbody>
    </table>
  );

  const renderSheetFooter = (pageNum: string) => (
    <div className="mt-10 pt-2 flex items-stretch text-[9pt] leading-snug">
      <div className="w-10 shrink-0 bg-[#943634] text-white font-bold flex items-center justify-center py-1 px-1.5">
        {pageNum}
      </div>
      <div className="flex-1 border-t border-zinc-600 py-1 px-2.5 text-zinc-900">
        <span className="italic">
          Laporan Kinerja {lkjModel.periodeLabel} {lkjModel.pihakPertama.jabatan}
        </span>{' '}
        |{' '}
        <span className="font-bold">
          {lkjModel.unitKerja.toUpperCase()}, {lkjModel.year}
        </span>
      </div>
    </div>
  );

  const renderPreviewNarrativeList = (items: string[]) => {
    const safeItems = items.length > 0 ? items : ['Tidak ada'];
    return (
      <ol className="list-decimal pl-12 space-y-0.5 text-justify">
        {safeItems.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ol>
    );
  };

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

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto xl:flex-1">
            <div className="col-span-2 sm:col-span-1 inline-flex items-center justify-center h-9 p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 lg:hidden">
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
              onClick={() => setIsEditorOpen((prev) => !prev)}
              className={`col-span-2 sm:col-span-1 h-9 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer ${
                isEditorOpen
                  ? 'bg-amber-700 hover:bg-amber-800 text-white ring-2 ring-amber-400/50'
                  : 'bg-amber-600 hover:bg-amber-700 text-white'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isEditorOpen ? 'Tutup Editor Narasi' : 'Edit Narasi LKj'}</span>
            </button>

            <button
              type="button"
              onClick={() => printDokumenLkjPdf(lkjModel)}
              className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-white dark:bg-zinc-800 hover:bg-stone-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 transition-colors cursor-pointer"
            >
              <Printer
                className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-300 shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">Cetak / PDF</span>
            </button>

            <button
              type="button"
              disabled={isDownloadingDocx}
              onClick={() => void handleDownloadWord()}
              className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-white dark:bg-zinc-800 hover:bg-stone-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              <FileDown className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-300 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {isDownloadingDocx ? 'Menyiapkan...' : 'Word (.docx)'}
              </span>
            </button>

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
                type="submit"
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Simpan Narasi {lkjModel.periodeLabel}</span>
              </button>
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
                onClick={() => printDokumenLkjPdf(lkjModel)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700"
              >
                <Printer className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                <span>Cetak / PDF</span>
              </button>
              <button
                type="button"
                disabled={isDownloadingDocx}
                onClick={() => void handleDownloadWord()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white disabled:opacity-50"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isDownloadingDocx ? 'Menyiapkan...' : 'Word (.docx)'}</span>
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
        <div className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 text-center">
          Pratinjau Kertas A4 Portrait (210 &times; 297 mm · Margin 3 cm / 2.3 cm · Cambria 12pt)
        </div>
        {/* Cover Sheet (no page number, 3 vertical black lines + 3 separate bottom lines) */}
        <A4SheetViewport
          orientation="portrait"
          zoomMode={zoomMode}
          style={cambriaStyle}
          className="px-[87px] py-[105px] flex flex-col justify-between items-center text-center"
        >
          <div className="space-y-3">
            <h1 className="text-[14pt] font-bold tracking-wide">{coverTitle}</h1>
            <div className="text-[14pt] font-bold uppercase">
              {lkjModel.pihakPertama.jabatan}
            </div>
          </div>

          <div
            className="flex-1 flex items-center justify-center my-6"
            dangerouslySetInnerHTML={{ __html: coverLinesSvg }}
          />

          <div className="space-y-3">
            <div className="text-[11pt] font-bold uppercase whitespace-nowrap">
              {coverLineOpd}
            </div>
            <div className="text-[12pt] font-bold uppercase">
              {coverLineKota}
            </div>
            <div className="text-[12pt] font-bold">{coverLineTahun}</div>
          </div>
        </A4SheetViewport>

        {/* Kata Pengantar (Page i) */}
        <A4SheetViewport
          orientation="portrait"
          zoomMode={zoomMode}
          style={cambriaStyle}
          className={sheetClass}
        >
          <div className="space-y-3">
            <h2 className="text-center font-bold text-[16pt] mb-5">
              KATA PENGANTAR
            </h2>
            <p className="text-justify indent-[1.25cm]">
              Puji syukur kami panjatkan ke hadirat Allah SWT karena atas
              limpahan rahmat dan karunia-Nya maka Laporan Kinerja (LKj){' '}
              {lkjModel.pihakPertama.jabatan} {lkjModel.periodeLabel} Tahun{' '}
              {lkjModel.year} dapat diselesaikan tepat waktu. Laporan Kinerja
              (LKj) sebagai bagian dari Sistem Akuntabilitas Kinerja Instansi
              Pemerintah (SAKIP) merupakan salah satu cara untuk mewujudkan tata
              kepemerintahan yang baik (good governance), mendorong peningkatan
              pelayanan publik dan mencegah praktik Korupsi, Kolusi, dan
              Nepotisme (KKN). Hal ini sekaligus bentuk laporan akuntabilitas
              kepada masyarakat umumnya dan Aparatur Sipil Negara pada khususnya
              bahwa {lkjModel.pihakPertama.jabatan} mempunyai komitmen dan tekad
              yang kuat untuk melaksanakan kinerja organisasi yang berorientasi
              pada hasil yang berupa output maupun outcomes.
            </p>
            <p className="text-justify indent-[1.25cm]">
              Di sisi yang lain laporan ini juga disusun untuk memberikan
              gambaran tentang tingkat keberhasilan capaian kinerja secara
              berkala dalam pelaksanaan tugas pokok, fungsi, dan kewenangan di
              dalam pengelolaan manajemen kinerja sebagai bentuk
              pertanggungjawaban kinerja. Sebagai media akuntabilitas kinerja,
              melalui laporan ini dapat diketahui tingkat efektivitas dan
              efisiensi kinerja {lkjModel.pihakPertama.jabatan} melalui
              pelaksanaan tugas dengan mendasarkan pada {pkLabel} Tahun{' '}
              {lkjModel.year} yang telah ditetapkan.
            </p>
            {renderAlignedSignatureBlock(false)}
          </div>
          {renderSheetFooter('i')}
        </A4SheetViewport>

        {/* Daftar Isi (Page ii) */}
        <A4SheetViewport
          orientation="portrait"
          zoomMode={zoomMode}
          style={cambriaStyle}
          className={sheetClass}
        >
          <div className="space-y-4">
            <h2 className="text-center font-bold text-[16pt] mb-6">
              DAFTAR ISI
            </h2>
            <div className="space-y-1.5">
              {frontMatter.daftarIsi.map((item, idx) =>
                renderTocItem(item, idx)
              )}
            </div>
          </div>
          {renderSheetFooter('ii')}
        </A4SheetViewport>

        {/* Daftar Tabel (Page iii) */}
        <A4SheetViewport
          orientation="portrait"
          zoomMode={zoomMode}
          style={cambriaStyle}
          className={sheetClass}
        >
          <div className="space-y-4">
            <h2 className="text-center font-bold text-[16pt] mb-6">
              DAFTAR TABEL
            </h2>
            <div className="space-y-2">
              {frontMatter.daftarTabel.map((item, idx) =>
                renderTocItem(item, idx)
              )}
            </div>
          </div>
          {renderSheetFooter('iii')}
        </A4SheetViewport>

        {/* Daftar Gambar (Page iv) */}
        <A4SheetViewport
          orientation="portrait"
          zoomMode={zoomMode}
          style={cambriaStyle}
          className={sheetClass}
        >
          <div className="space-y-4">
            <h2 className="text-center font-bold text-[16pt] mb-6">
              DAFTAR GAMBAR
            </h2>
            <div className="space-y-2">
              {frontMatter.daftarGambar.map((item, idx) =>
                renderTocItem(item, idx)
              )}
            </div>
          </div>
          {renderSheetFooter('iv')}
        </A4SheetViewport>

        {/* BAB I Pendahuluan (Page 1) */}
        <A4SheetViewport
          orientation="portrait"
          zoomMode={zoomMode}
          style={cambriaStyle}
          className={sheetClass}
        >
          <div className="space-y-3">
            <div className="text-left font-bold text-[24pt] leading-[1.15] text-[#943634] border-b-2 border-[#943634] pb-2 mb-5">
              <div>BAB I</div>
              <div>PENDAHULUAN</div>
            </div>

            <div className="space-y-1.5">
              <h3 className="flex items-baseline font-bold text-[12pt]">
                <span className="w-7 shrink-0">A.</span>
                <span>{bab1TitleOnly}</span>
              </h3>
              <div className="space-y-1.5">
                {parseTupoksiBlocks(lkjModel.tugasPokokFungsi).map((blk, idx) =>
                  blk.kind === 'numbered' ? (
                    <div
                      key={idx}
                      className="flex items-baseline pl-7 text-justify"
                    >
                      <span className="w-6 shrink-0">{blk.num}</span>
                      <span className="flex-1">{blk.text}</span>
                    </div>
                  ) : (
                    <p
                      key={idx}
                      className="pl-7 indent-[1.25cm] text-justify"
                    >
                      {blk.text}
                    </p>
                  )
                )}
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="flex items-baseline font-bold text-[12pt]">
                <span className="w-7 shrink-0">B.</span>
                <span>Struktur Jabatan</span>
              </h3>
              <p className="pl-7 indent-[1.25cm] text-justify">
                Struktur organisasi jabatan {lkjModel.pihakPertama.jabatan},
                sebagaimana Gambar 1.1 di bawah ini:
              </p>
              <div className="text-center font-bold text-[11pt] pt-2">
                Gambar 1. 1 Struktur Organisasi Jabatan{' '}
                {lkjModel.pihakPertama.jabatan}
              </div>
              <div
                className="w-full flex justify-center pt-1"
                dangerouslySetInnerHTML={{ __html: lkjModel.strukturSvg }}
              />
            </div>
          </div>
          {renderSheetFooter('1')}
        </A4SheetViewport>

        {/* BAB II Akuntabilitas Kinerja Jabatan */}
        <A4SheetViewport
          orientation="portrait"
          zoomMode={zoomMode}
          style={cambriaStyle}
          className={sheetClass}
        >
          <div className="space-y-3">
            <div className="text-left font-bold text-[24pt] leading-[1.15] text-[#943634] border-b-2 border-[#943634] pb-2 mb-5">
              <div>BAB II</div>
              <div>AKUNTABILITAS KINERJA JABATAN</div>
            </div>

            <h3 className="flex items-baseline font-bold text-[12pt]">
              <span className="w-7 shrink-0">A.</span>
              <span>{pkLabel}</span>
            </h3>
            <p className="pl-7 indent-[1.25cm] text-justify">
              {pkSentenceStart} merupakan dokumen yang berisikan penugasan dari
              pimpinan instansi yang lebih tinggi kepada pimpinan instansi yang
              lebih rendah untuk melaksanakan program/kegiatan dan sub kegiatan
              yang disertai dengan indikator kinerja. Melalui{' '}
              {pkLabel.toLowerCase()}, terwujudlah komitmen penerima amanah dan
              kesepakatan antara penerima dan pemberi amanah atas kinerja
              terukur tertentu berdasarkan tugas, fungsi, dan wewenang serta
              sumber daya yang tersedia.
            </p>
            <p className="pl-7 indent-[1.25cm] text-justify">
              {pkLabel} {lkjModel.pihakPertama.jabatan} Tahun {lkjModel.year}{' '}
              adalah sebagai berikut:
            </p>

            <div className="text-center font-bold text-[11pt] pt-1">
              Tabel 2. 1 {pkLabel} {lkjModel.pihakPertama.jabatan} Tahun{' '}
              {lkjModel.year}
            </div>
            <table className="w-full border-collapse border border-black text-[9.5pt] leading-snug">
              <thead>
                <tr className="bg-zinc-200 text-center font-bold">
                  <th className="border border-black py-1.5 px-1 w-[5%]">
                    NO.
                  </th>
                  <th className="border border-black py-1.5 px-1.5 w-[23%]">
                    {lkjModel.pkModel.sasaranColumnHeader}
                  </th>
                  <th className="border border-black py-1.5 px-1.5 w-[26%]">
                    INDIKATOR KINERJA
                  </th>
                  <th className="border border-black py-1.5 px-1 w-[13%]">
                    TARGET
                  </th>
                  <th className="border border-black py-1.5 px-1.5 w-[33%]">
                    KETERANGAN
                  </th>
                </tr>
              </thead>
              <tbody>
                {lkjModel.pkModel.sections.map((sec, sIdx) => (
                  <React.Fragment key={sIdx}>
                    {sec.sectionTitle && (
                      <tr className="bg-zinc-100 font-bold">
                        <td
                          colSpan={5}
                          className="border border-black py-1 px-2"
                        >
                          {sec.sectionTitle}
                        </td>
                      </tr>
                    )}
                    {sec.groups.map((g) =>
                      g.items.map((it, i) => (
                        <tr key={`${sIdx}-${g.no}-${i}`} className="align-top">
                          {i === 0 && (
                            <>
                              <td
                                rowSpan={g.items.length}
                                className="border border-black py-1.5 px-1 text-center"
                              >
                                {g.no}
                              </td>
                              <td
                                rowSpan={g.items.length}
                                className="border border-black py-1.5 px-1.5"
                              >
                                {g.sasaranLabel}
                              </td>
                            </>
                          )}
                          <td className="border border-black py-1.5 px-1.5">
                            {it.indikator}
                          </td>
                          <td className="border border-black py-1.5 px-1 text-center">
                            {it.targetDisplay}
                          </td>
                          <td className="border border-black py-1.5 px-1.5 space-y-0.5 text-[9pt]">
                            {!it.hideKeterangan && (
                              <>
                                <div className="whitespace-pre-line">
                                  <span className="font-bold">Formulasi: </span>
                                  {it.formulasi}
                                </div>
                                <div>
                                  <span className="font-bold">
                                    Tipe capaian:{' '}
                                  </span>
                                  {it.tipeCapaian}
                                </div>
                                <div>
                                  <span className="font-bold">
                                    Sumber data:{' '}
                                  </span>
                                  {it.sumberData}
                                </div>
                              </>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>

            <h3 className="flex items-baseline font-bold text-[12pt] pt-3">
              <span className="w-7 shrink-0">B.</span>
              <span>Capaian Kinerja</span>
            </h3>
            <p className="pl-7 indent-[1.25cm] text-justify">
              Pengukuran capaian kinerja dilakukan dengan cara membandingkan
              antara target dengan realisasi indikator kinerja kegiatan.
            </p>

            <div className="pl-7 space-y-3">
              <div className="flex items-baseline text-justify">
                <span className="w-6 shrink-0">1.</span>
                <div className="flex-1 space-y-2">
                  <div>
                    Apabila semakin tinggi realisasi menunjukkan semakin
                    tingginya kinerja atau semakin rendah realisasi menunjukkan
                    makin rendahnya kinerja dengan rumus:
                  </div>
                  <div className="border-2 border-[#c0504d] px-4 py-2 text-[11pt] text-center">
                    Capaian Indikator Kinerja ={' '}
                    {renderStackedFraction('Realisasi', 'Target')} x 100%
                  </div>
                </div>
              </div>

              <div className="flex items-baseline text-justify">
                <span className="w-6 shrink-0">2.</span>
                <div className="flex-1 space-y-2">
                  <div>
                    Apabila semakin tinggi realisasi menunjukkan semakin
                    rendahnya kinerja atau semakin rendah realisasi menunjukkan
                    semakin tingginya kinerja, rumus:
                  </div>
                  <div className="border-2 border-[#c0504d] px-4 py-2 text-[11pt] text-center">
                    Capaian Indikator Kinerja ={' '}
                    {renderStackedFraction('Target', 'Realisasi')} x 100%
                  </div>
                </div>
              </div>

              {lkjModel.isStruktural && (
                <div className="flex items-baseline text-justify">
                  <span className="w-6 shrink-0">3.</span>
                  <div className="flex-1 space-y-1.5">
                    <div>Rumus Efisiensi</div>
                    <div>
                      Rumus efisiensi penggunaan sumber daya sebagai berikut:
                    </div>
                    <div className="border-2 border-[#c0504d] px-4 py-2 text-[11pt] text-center">
                      Efisiensi = ({' '}
                      {renderStackedFraction(
                        'capaian kinerja',
                        'capaian anggaran',
                        true
                      )}{' '}
                      ) &minus; 1 <span className="italic">x</span> 100
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="pl-7 pt-2">CAPAIAN INDIKATOR KINERJA</div>
            <p className="pl-7 indent-[1.25cm] text-justify">
              Penilaian capaian kinerja untuk setiap indikator kinerja sasaran
              sesuai Permendagri Nomor 54 Tahun 2010, menggunakan interpretasi
              penilaian dengan pengukuran dengan skala ordinal yaitu:
            </p>

            <div className="text-center font-bold text-[11pt]">
              Tabel 2. 2 Pengukuran dengan Skala Ordinal
            </div>
            <table className="w-full border-collapse border border-black text-[10pt]">
              <thead>
                <tr className="bg-zinc-200 text-center font-bold">
                  <th className="border border-black py-1.5 px-2 w-[35%]">
                    Skala Ordinal
                  </th>
                  <th className="border border-black py-1.5 px-2 w-[65%]">
                    Predikat / Kategori
                  </th>
                </tr>
              </thead>
              <tbody>
                {SKALA_ORDINAL_ROWS.map((r) => (
                  <tr key={r.skala}>
                    <td className="border border-black py-1 px-2 text-center">
                      {r.skala}
                    </td>
                    <td className="border border-black py-1 px-2">
                      {r.predikat}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p className="pl-7 indent-[1.25cm] text-justify pt-2">
              Adapun capaian kinerja {lkjModel.pihakPertama.jabatan}{' '}
              {lkjModel.periodeLabel} Tahun {lkjModel.year} sebagaimana Tabel
              2.3 di bawah ini:
            </p>

            <div className="text-center font-bold text-[11pt]">
              Tabel 2. 3 Pengukuran Kinerja {lkjModel.pihakPertama.jabatan}{' '}
              {lkjModel.periodeLabel} Tahun {lkjModel.year}
            </div>
            <table className="w-full border-collapse border border-black text-[9.5pt]">
              <thead>
                <tr className="bg-zinc-200 text-center font-bold">
                  <th className="border border-black py-1.5 px-1 w-[5%]">
                    No.
                  </th>
                  <th className="border border-black py-1.5 px-1.5 w-[24%]">
                    {lkjModel.sasaranColumnHeader}
                  </th>
                  <th className="border border-black py-1.5 px-1.5 w-[27%]">
                    Indikator Kinerja
                  </th>
                  <th className="border border-black py-1.5 px-1 w-[11%]">
                    Target Tahunan
                  </th>
                  <th className="border border-black py-1.5 px-1 w-[11%]">
                    Target {lkjModel.periodeShortCol}
                  </th>
                  <th className="border border-black py-1.5 px-1 w-[11%]">
                    Realisasi {lkjModel.periodeShortCol}
                  </th>
                  <th className="border border-black py-1.5 px-1 w-[11%]">
                    % Capaian
                  </th>
                </tr>
              </thead>
              <tbody>
                {lkjModel.measurementSections.map((sec) => (
                  <React.Fragment key={sec.sectionLabel}>
                    <tr className="bg-zinc-100 font-bold">
                      <td colSpan={7} className="border border-black py-1 px-2">
                        {sec.sectionLabel}
                      </td>
                    </tr>
                    {sec.rows.map((r, rIdx) => (
                      <tr
                        key={`${sec.sectionLabel}-${r.no}-${rIdx}`}
                        className="align-top"
                      >
                        {r.groupSize !== 0 && (
                          <>
                            <td
                              rowSpan={r.groupSize > 1 ? r.groupSize : undefined}
                              className="border border-black py-1.5 px-1 text-center"
                            >
                              {r.no}
                            </td>
                            <td
                              rowSpan={r.groupSize > 1 ? r.groupSize : undefined}
                              className="border border-black py-1.5 px-1.5"
                            >
                              {r.sasaran}
                            </td>
                          </>
                        )}
                        <td className="border border-black py-1.5 px-1.5">
                          {r.indikator}
                        </td>
                        <td className="border border-black py-1.5 px-1 text-center">
                          {r.targetTahunanDisplay}
                        </td>
                        <td className="border border-black py-1.5 px-1 text-center">
                          {r.targetPeriodeDisplay}
                        </td>
                        <td className="border border-black py-1.5 px-1 text-center">
                          {r.realisasiPeriodeDisplay}
                        </td>
                        <td className="border border-black py-1.5 px-1 text-center font-bold">
                          {r.isZeroTargetWithRealisasi ? (
                            <span className="text-[8pt]">
                              Belum dapat dihitung
                            </span>
                          ) : (
                            formatPct(r.capaianPercent)
                          )}
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
                <tr className="bg-zinc-200 font-bold">
                  <td
                    colSpan={6}
                    className="border border-black py-1.5 px-2 text-right"
                  >
                    Rata-rata Capaian
                  </td>
                  <td className="border border-black py-1.5 px-1 text-center">
                    {lkjModel.kinerjaBelumDapatDihitung ? (
                      <span className="text-[8pt]">
                        {lkjModel.rataRataCapaianKinerja === 0
                          ? '0% (Belum dapat dihitung)'
                          : 'Belum dapat dihitung'}
                      </span>
                    ) : (
                      formatPct(lkjModel.rataRataCapaianKinerja)
                    )}
                  </td>
                </tr>
              </tbody>
            </table>

            {lkjModel.kinerjaBelumDapatDihitung ? (
              <p className="pl-7 indent-[1.25cm] text-justify pt-1">
                Dari tabel di atas dapat dilihat bahwa capaian kinerja{' '}
                {lkjModel.pihakPertama.jabatan} pada {lkjModel.periodeLabel}{' '}
                <strong>belum dapat dihitung</strong>
                {lkjModel.rataRataCapaianKinerja === 0 ? (
                  <>
                    {' '}
                    (rata-rata capaian <strong>0%</strong>)
                  </>
                ) : null}
                .
                {lkjModel.kinerjaBelumDapatDihitungNote
                  ? ` ${lkjModel.kinerjaBelumDapatDihitungNote}`
                  : ''}
              </p>
            ) : (
              <p className="pl-7 indent-[1.25cm] text-justify pt-1">
                Dari tabel di atas dapat dilihat bahwa rata-rata capaian kinerja{' '}
                {lkjModel.pihakPertama.jabatan} adalah sebesar{' '}
                <strong>{formatPct(lkjModel.rataRataCapaianKinerja)}</strong>{' '}
                dengan kategori <strong>{lkjModel.kategoriKinerja}</strong>.
                {lkjModel.hasZeroTargetWithRealisasi &&
                lkjModel.kinerjaBelumDapatDihitungNote
                  ? ` ${lkjModel.kinerjaBelumDapatDihitungNote}`
                  : ''}
              </p>
            )}

            <div className="space-y-1">
              <p className="pl-7 indent-[1.25cm] text-justify font-bold">
                Faktor Pendukung keberhasilan capaian kinerja pada{' '}
                {lkjModel.periodeLabel} ini adalah sebagai berikut:
              </p>
              {renderPreviewNarrativeList(lkjModel.faktorPendukung)}
            </div>
            <div className="space-y-1">
              <p className="pl-7 indent-[1.25cm] text-justify font-bold">
                Faktor Penghambat capaian kinerja pada {lkjModel.periodeLabel}{' '}
                ini adalah sebagai berikut:
              </p>
              {renderPreviewNarrativeList(lkjModel.faktorPenghambat)}
            </div>
            <div className="space-y-1">
              <p className="pl-7 indent-[1.25cm] text-justify font-bold">
                Upaya yang dilakukan guna mendukung capaian kinerja pada periode
                selanjutnya adalah sebagai berikut:
              </p>
              {renderPreviewNarrativeList(lkjModel.upayaTindakLanjut)}
            </div>

            {lkjModel.isStruktural && (
              <div className="pt-3 space-y-3">
                <h3 className="flex items-baseline font-bold text-[12pt]">
                  <span className="w-7 shrink-0">C.</span>
                  <span>Capaian Anggaran</span>
                </h3>
                <p className="pl-7 indent-[1.25cm] text-justify">
                  Dalam rangka mencapai tujuan dan sasaran organisasi telah
                  didukung dengan program dan kegiatan dalam APBD. Realisasi
                  anggaran program dan kegiatan sebagai berikut:
                </p>
                <div className="text-center font-bold text-[11pt]">
                  Tabel 2. 4 Pagu Anggaran dan Realisasi Belanja Langsung Tahun
                  Anggaran {lkjModel.year}
                </div>
                <table className="w-full border-collapse border border-black text-[9.5pt]">
                  <thead>
                    <tr className="bg-zinc-200 text-center font-bold">
                      <th className="border border-black py-1.5 px-1 w-[5%]">
                        No
                      </th>
                      <th className="border border-black py-1.5 px-1.5 w-[35%]">
                        {lkjModel.budgetColumnHeader}
                      </th>
                      <th className="border border-black py-1.5 px-1.5 w-[17%]">
                        Pagu Tahunan (Rp)
                      </th>
                      <th className="border border-black py-1.5 px-1.5 w-[17%]">
                        Target {lkjModel.periodeShortCol} (Rp)
                      </th>
                      <th className="border border-black py-1.5 px-1.5 w-[16%]">
                        Realisasi {lkjModel.periodeShortCol} (Rp)
                      </th>
                      <th className="border border-black py-1.5 px-1 w-[10%]">
                        % Capaian
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {lkjModel.budgetRows.map((b) => (
                      <tr key={b.no} className="align-top">
                        <td className="border border-black py-1.5 px-1 text-center">
                          {b.no}
                        </td>
                        <td className="border border-black py-1.5 px-1.5">
                          {b.nama}
                        </td>
                        <td className="border border-black py-1.5 px-1.5 text-right tabular-nums whitespace-nowrap">
                          {formatRupiahPk(b.paguTahunan)}
                        </td>
                        <td className="border border-black py-1.5 px-1.5 text-right tabular-nums whitespace-nowrap">
                          {formatRupiahPk(b.targetSdPeriode)}
                        </td>
                        <td className="border border-black py-1.5 px-1.5 text-right tabular-nums whitespace-nowrap">
                          {formatRupiahPk(b.realisasiSdPeriode)}
                        </td>
                        <td className="border border-black py-1.5 px-1 text-center font-bold">
                          {b.isZeroTargetWithRealisasi ? (
                            <span className="text-[8pt]">
                              Belum dapat dihitung
                            </span>
                          ) : (
                            formatPct(b.capaianPercent)
                          )}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-zinc-200 font-bold">
                      <td
                        colSpan={5}
                        className="border border-black py-1.5 px-2 text-right"
                      >
                        Rata-rata Capaian Anggaran
                      </td>
                      <td className="border border-black py-1.5 px-1 text-center">
                        {formatPct(lkjModel.rataRataCapaianAnggaran)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {lkjModel.efisiensiPercent === null ||
                lkjModel.kinerjaBelumDapatDihitung ? (
                  <p className="pl-7 indent-[1.25cm] text-justify">
                    Dari tabel di atas dapat dilihat bahwa rata-rata realisasi
                    anggaran pada {lkjModel.periodeLabel} adalah sebesar{' '}
                    <strong>
                      {formatPct(lkjModel.rataRataCapaianAnggaran)}
                    </strong>
                    . Apabila dibandingkan dengan capaian kinerja{' '}
                    {lkjModel.periodeLabel}{' '}
                    {lkjModel.kinerjaBelumDapatDihitung ? (
                      <>
                        yang <strong>belum dapat dihitung</strong>
                      </>
                    ) : (
                      <>
                        sebesar{' '}
                        <strong>
                          {formatPct(lkjModel.rataRataCapaianKinerja)}
                        </strong>
                      </>
                    )}
                    , maka tingkat efisiensi penggunaan sumber daya{' '}
                    <strong>belum dapat dihitung</strong>.
                  </p>
                ) : (
                  <p className="pl-7 indent-[1.25cm] text-justify">
                    Dari tabel di atas dapat dilihat bahwa rata-rata realisasi
                    anggaran pada {lkjModel.periodeLabel} adalah sebesar{' '}
                    <strong>
                      {formatPct(lkjModel.rataRataCapaianAnggaran)}
                    </strong>
                    . Apabila dibandingkan dengan capaian kinerja{' '}
                    {lkjModel.periodeLabel} sebesar{' '}
                    <strong>
                      {formatPct(lkjModel.rataRataCapaianKinerja)}
                    </strong>
                    , maka tingkat efisiensi penggunaan sumber daya adalah
                    sebesar{' '}
                    <strong>{formatPct(lkjModel.efisiensiPercent)}</strong>.
                  </p>
                )}
                <div className="space-y-1">
                  <p className="pl-7 indent-[1.25cm] text-justify">
                    Efisiensi tersebut dikarenakan beberapa hal di antaranya:
                  </p>
                  {renderPreviewNarrativeList(lkjModel.alasanEfisiensi)}
                </div>
              </div>
            )}
          </div>
          {renderSheetFooter('2')}
        </A4SheetViewport>

        {/* BAB III Penutup + Aligned 2-Column Signature Block */}
        <A4SheetViewport
          orientation="portrait"
          zoomMode={zoomMode}
          style={cambriaStyle}
          className={sheetClass}
        >
          <div className="space-y-3">
            <div className="text-left font-bold text-[24pt] leading-[1.15] text-[#943634] border-b-2 border-[#943634] pb-2 mb-5">
              <div>BAB III</div>
              <div>PENUTUP</div>
            </div>

            <div className="space-y-1.5">
              <h3 className="flex items-baseline font-bold text-[12pt]">
                <span className="w-7 shrink-0">A.</span>
                <span>Kesimpulan</span>
              </h3>
              {lkjModel.kinerjaBelumDapatDihitung ? (
                <p className="pl-7 indent-[1.25cm] text-justify">
                  Berdasarkan hasil pengukuran kinerja di atas dapat disimpulkan
                  bahwa realisasi capaian kinerja{' '}
                  {lkjModel.pihakPertama.jabatan} {lkjModel.periodeLabel} Tahun{' '}
                  {lkjModel.year} <strong>belum dapat dihitung</strong>
                  {lkjModel.rataRataCapaianKinerja === 0 ? (
                    <>
                      {' '}
                      (rata-rata capaian <strong>0%</strong>)
                    </>
                  ) : null}
                  .
                  {lkjModel.kinerjaBelumDapatDihitungNote
                    ? ` ${lkjModel.kinerjaBelumDapatDihitungNote}`
                    : ''}
                </p>
              ) : (
                <p className="pl-7 indent-[1.25cm] text-justify">
                  Berdasarkan hasil pengukuran kinerja di atas dapat disimpulkan
                  bahwa realisasi capaian kinerja{' '}
                  {lkjModel.pihakPertama.jabatan} {lkjModel.periodeLabel} Tahun{' '}
                  {lkjModel.year} adalah sebesar{' '}
                  <strong>{formatPct(lkjModel.rataRataCapaianKinerja)}</strong>{' '}
                  dengan kategori <strong>"{lkjModel.kategoriKinerja}"</strong>.
                  {lkjModel.hasZeroTargetWithRealisasi &&
                  lkjModel.kinerjaBelumDapatDihitungNote
                    ? ` ${lkjModel.kinerjaBelumDapatDihitungNote}`
                    : ''}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <h3 className="flex items-baseline font-bold text-[12pt]">
                <span className="w-7 shrink-0">B.</span>
                <span>Rekomendasi</span>
              </h3>
              <p className="pl-7 indent-[1.25cm] text-justify">
                Berdasarkan kesimpulan di atas, maka yang dapat direkomendasikan
                untuk perbaikan perencanaan kinerja{' '}
                {lkjModel.pihakPertama.jabatan} {lkjModel.periodeLabel} Tahun{' '}
                {lkjModel.year} adalah sebagai berikut:
              </p>
              {renderPreviewNarrativeList(lkjModel.rekomendasi)}
            </div>

            {renderAlignedSignatureBlock(true)}
          </div>
          {renderSheetFooter(lkjModel.isStruktural ? '5' : '4')}
        </A4SheetViewport>
        </div>
      </div>
    </div>
  );
};
