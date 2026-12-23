import React, { useState } from 'react';
import {
  RenstraKegiatan,
  RenstraProgram,
  RenstraSasaran,
  RenstraSubkegiatan,
  RenstraTujuan,
} from '../types/renstra';
import { formatRupiah } from '../utils/cascadingRenstraData';
import {
  ChevronRight,
  ChevronDown,
  Edit3,
  Search,
  RotateCcw,
} from 'lucide-react';

interface RenstraPohonKinerjaProps {
  tujuans?: RenstraTujuan[];
  programs: RenstraProgram[];
  selectedYear: number;
  onEditTujuan?: (tujuan: RenstraTujuan) => void;
  onEditSasaran?: (sasaran: RenstraSasaran) => void;
  onEditProgram: (prog: RenstraProgram) => void;
  onEditKegiatan: (keg: RenstraKegiatan) => void;
  onEditSubkegiatan: (sub: RenstraSubkegiatan) => void;
}

export const RenstraPohonKinerja: React.FC<RenstraPohonKinerjaProps> = ({
  tujuans = [],
  programs,
  selectedYear,
  onEditTujuan,
  onEditSasaran,
  onEditProgram,
  onEditKegiatan,
  onEditSubkegiatan,
}) => {
  const [selectedProgram, setSelectedProgram] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedTujuans, setExpandedTujuans] = useState<Set<string>>(
    new Set(tujuans.map((t) => t.id))
  );
  const [expandedSasarans, setExpandedSasarans] = useState<Set<string>>(
    new Set(tujuans.flatMap((t) => t.indikatorList.flatMap((it) => it.sasarans.map((s) => s.id))))
  );
  const [expandedPrograms, setExpandedPrograms] = useState<Set<string>>(
    new Set(programs.map((p) => p.id))
  );
  const [expandedIndikators, setExpandedIndikators] = useState<Set<string>>(
    new Set(programs.flatMap((p) => p.indikatorList.map((i) => i.id)))
  );
  const [expandedKegiatans, setExpandedKegiatans] = useState<Set<string>>(new Set());

  const toggleTujuan = (id: string) => {
    setExpandedTujuans((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSasaran = (id: string) => {
    setExpandedSasarans((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleProgram = (id: string) => {
    setExpandedPrograms((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleIndikator = (id: string) => {
    setExpandedIndikators((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleKegiatan = (id: string) => {
    setExpandedKegiatans((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedTujuans(new Set(tujuans.map((t) => t.id)));
    setExpandedSasarans(
      new Set(tujuans.flatMap((t) => t.indikatorList.flatMap((it) => it.sasarans.map((s) => s.id))))
    );
    setExpandedPrograms(new Set(programs.map((p) => p.id)));
    setExpandedIndikators(new Set(programs.flatMap((p) => p.indikatorList.map((i) => i.id))));
    setExpandedKegiatans(
      new Set(programs.flatMap((p) => p.indikatorList.flatMap((i) => i.kegiatans.map((k) => k.id))))
    );
  };

  const collapseAll = () => {
    setExpandedTujuans(new Set());
    setExpandedSasarans(new Set());
    setExpandedPrograms(new Set());
    setExpandedIndikators(new Set());
    setExpandedKegiatans(new Set());
  };

  const resetFilters = () => {
    setSelectedProgram('all');
    setSearchQuery('');
  };

  const filteredPrograms = programs.filter((p) => {
    if (selectedProgram !== 'all' && p.kode !== selectedProgram) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchProg = p.kode.toLowerCase().includes(q) || p.nama.toLowerCase().includes(q);
      const matchInd = p.indikatorList.some((i) => i.nama.toLowerCase().includes(q));
      const matchKeg = p.indikatorList.some((i) =>
        i.kegiatans.some((k) => k.kode.toLowerCase().includes(q) || k.nama.toLowerCase().includes(q))
      );
      const matchSub = p.indikatorList.some((i) =>
        i.kegiatans.some((k) =>
          k.subkegiatans.some(
            (s) => s.kode.toLowerCase().includes(q) || s.nama.toLowerCase().includes(q)
          )
        )
      );
      return matchProg || matchInd || matchKeg || matchSub;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Toolbar Filter & Kontrol */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="tree-program-filter" className="sr-only">
            Filter Program
          </label>
          <select
            id="tree-program-filter"
            value={selectedProgram}
            onChange={(e) => setSelectedProgram(e.target.value)}
            className="min-h-9 text-xs px-3 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-zinc-100 font-bold"
          >
            <option value="all">Semua Program ({programs.length})</option>
            {programs.map((p) => (
              <option key={p.kode} value={p.kode}>
                {p.kode} - {p.nama}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={expandAll}
            className="min-h-9 px-3 py-1.5 text-xs font-bold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg"
          >
            Buka Semua
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="min-h-9 px-3 py-1.5 text-xs font-bold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg"
          >
            Tutup Semua
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 dark:text-zinc-400 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Cari indikator atau nomenklatur..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-h-9 w-full text-xs pl-9 pr-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100"
          />
        </div>
      </div>

      {/* Cascading Tree View */}
      {filteredPrograms.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-8 text-center shadow-xs">
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Tidak ada data yang cocok dengan filter atau pencarian.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-3 min-h-9 inline-flex items-center gap-2 px-4 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Filter</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {(() => {
            const renderProgramArticle = (program: RenstraProgram) => {
              const isProgramExpanded = expandedPrograms.has(program.id);

              return (
                <article
                  key={program.id}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs"
                >
                {/* Level 1: Program Header Node */}
                <div className="p-4 bg-zinc-950 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleProgram(program.id)}
                      aria-expanded={isProgramExpanded}
                      className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white shrink-0"
                    >
                      {isProgramExpanded ? (
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold px-2 py-0.5 bg-amber-600 text-white rounded">
                          {program.kode}
                        </span>
                        <span className="text-[11px] text-zinc-300 font-semibold">
                          {program.indikatorList.length} Indikator Program
                        </span>
                      </div>
                      <h2 className="text-base font-extrabold tracking-tight mt-1 text-white">
                        {program.nama}
                      </h2>
                      <p className="text-xs text-zinc-300 mt-0.5">
                        Outcome: {program.outcome}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0">
                    <div className="text-left sm:text-right">
                      <div className="text-[11px] text-zinc-400">
                        Pagu ({selectedYear})
                      </div>
                      <div className="text-sm font-extrabold font-mono text-amber-400">
                        {formatRupiah(program.pagu[selectedYear])}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditProgram(program)}
                      title="Edit Target Program"
                      className="min-h-9 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 border border-zinc-700"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit Target</span>
                    </button>
                  </div>
                </div>

                {/* Level 2: Indikator List */}
                {isProgramExpanded && (
                  <div className="p-4 space-y-3 bg-zinc-50/70 dark:bg-zinc-950/40">
                    {program.indikatorList.map((indikator, indIdx) => {
                      const isIndExpanded = expandedIndikators.has(indikator.id);

                      return (
                        <div
                          key={indikator.id}
                          className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                            <div className="flex items-start gap-2.5">
                              <button
                                type="button"
                                onClick={() => toggleIndikator(indikator.id)}
                                aria-expanded={isIndExpanded}
                                className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 shrink-0"
                              >
                                {isIndExpanded ? (
                                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                                ) : (
                                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                                )}
                              </button>

                              <div>
                                <span className="text-[11px] font-mono font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 px-2 py-0.5 rounded">
                                  Indikator #{indIdx + 1}
                                </span>
                                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mt-1">
                                  {indikator.nama}
                                </h3>
                                <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                                  <span>Baseline 2024: <strong>{indikator.baseline2024}</strong></span>
                                  <span>·</span>
                                  <span className="text-amber-700 dark:text-amber-400 font-bold">
                                    Target {selectedYear}: {indikator.targets[selectedYear] ?? '-'} {indikator.satuan}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-2 pl-11 sm:pl-0 shrink-0">
                              <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100 text-xs">
                                {formatRupiah(indikator.pagu[selectedYear])}
                              </span>
                              <button
                                type="button"
                                onClick={() => onEditProgram(program)}
                                title="Edit Target Indikator Program"
                                className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-amber-700 hover:text-white text-zinc-700 dark:text-zinc-200"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          {/* Level 3: Kegiatans */}
                          {isIndExpanded && (
                            <div className="mt-3 space-y-2.5 pl-3 sm:pl-5 border-l-2 border-amber-500/40">
                              {indikator.kegiatans.map((kegiatan) => {
                                const isKegExpanded = expandedKegiatans.has(kegiatan.id);

                                return (
                                  <div
                                    key={kegiatan.id}
                                    className="bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3"
                                  >
                                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                                      <div className="flex items-start gap-2.5">
                                        <button
                                          type="button"
                                          onClick={() => toggleKegiatan(kegiatan.id)}
                                          aria-expanded={isKegExpanded}
                                          className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-lg text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shrink-0"
                                        >
                                          {isKegExpanded ? (
                                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                                          ) : (
                                            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                                          )}
                                        </button>

                                        <div>
                                          <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono text-[11px] font-bold text-zinc-800 dark:text-zinc-200 bg-zinc-200/80 dark:bg-zinc-800 px-2 py-0.5 rounded">
                                              {kegiatan.kode}
                                            </span>
                                            <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                              {kegiatan.nama}
                                            </span>
                                          </div>
                                          <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                                            Indikator: {kegiatan.indikator} · Target {selectedYear}:{' '}
                                            <strong className="text-zinc-900 dark:text-zinc-100">
                                              {kegiatan.targets[selectedYear] ?? '-'} {kegiatan.satuan}
                                            </strong>
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex items-center justify-between sm:justify-end gap-2 pl-10 sm:pl-0 shrink-0">
                                        <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100 text-xs">
                                          {formatRupiah(kegiatan.pagu[selectedYear])}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => onEditKegiatan(kegiatan)}
                                          title={`Edit Target Kegiatan ${kegiatan.kode}`}
                                          className="min-h-8 px-2.5 py-1 inline-flex items-center gap-1 rounded-lg bg-white dark:bg-zinc-800 hover:bg-amber-700 hover:text-white text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 text-[11px] font-semibold"
                                        >
                                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>Target</span>
                                        </button>
                                      </div>
                                    </div>

                                    {/* Level 4: Subkegiatans */}
                                    {isKegExpanded && (
                                      <div className="mt-2.5 pl-3 sm:pl-5 border-l-2 border-zinc-300 dark:border-zinc-700 pt-2 border-t border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
                                        {kegiatan.subkegiatans.map((sub) => (
                                          <div
                                            key={sub.id}
                                            className="py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-white dark:hover:bg-zinc-900/60 px-2 rounded-lg"
                                          >
                                            <div className="flex-1">
                                              <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-mono text-[11px] text-zinc-700 dark:text-zinc-300 font-bold">
                                                  {sub.kode}
                                                </span>
                                                <span className="font-bold text-zinc-900 dark:text-zinc-100">
                                                  {sub.nama}
                                                </span>
                                              </div>
                                              <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                                                Indikator: {sub.indikator} · Target {selectedYear}:{' '}
                                                <strong>
                                                  {sub.targets[selectedYear] ?? '-'} {sub.satuan}
                                                </strong>
                                              </div>
                                            </div>

                                            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 font-mono">
                                              <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                                {formatRupiah(sub.pagu[selectedYear])}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => onEditSubkegiatan(sub)}
                                                className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-lg text-zinc-700 dark:text-zinc-200 hover:bg-amber-700 hover:text-white bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700"
                                                title="Edit Target & Pagu Subkegiatan"
                                              >
                                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                              </button>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
            };

            if (tujuans.length === 0) {
              return filteredPrograms.map((prog) => renderProgramArticle(prog));
            }

            const filteredByKode = new Map(filteredPrograms.map((p) => [p.kode, p]));

            return tujuans.map((tujuan) => {
              const isTujuanExpanded = expandedTujuans.has(tujuan.id);
              return (
                <section
                  key={tujuan.id}
                  className="rounded-2xl border-2 border-amber-400/50 dark:border-amber-700/60 bg-stone-50/70 dark:bg-zinc-950/60 overflow-hidden shadow-xs"
                >
                  {/* Tujuan Header */}
                  <div className="p-4 bg-zinc-900 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleTujuan(tujuan.id)}
                        aria-expanded={isTujuanExpanded}
                        className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white shrink-0"
                      >
                        {isTujuanExpanded ? (
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-amber-600 text-white">
                            TUJUAN {tujuan.kode}
                          </span>
                          <span className="text-[11px] text-zinc-300 font-semibold">
                            {tujuan.indikatorList.length} Indikator Tujuan
                          </span>
                        </div>
                        <h2 className="text-base font-extrabold text-white mt-1">
                          {tujuan.nama}
                        </h2>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pl-12 sm:pl-0">
                      <div className="text-left sm:text-right">
                        <div className="text-[11px] text-zinc-400">
                          Pagu ({selectedYear})
                        </div>
                        <div className="text-sm font-extrabold font-mono text-amber-400">
                          {formatRupiah(tujuan.pagu[selectedYear] || 0)}
                        </div>
                      </div>
                      {onEditTujuan && (
                        <button
                          type="button"
                          onClick={() => onEditTujuan(tujuan)}
                          className="min-h-9 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 border border-zinc-700"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit Tujuan</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isTujuanExpanded && (
                    <div className="p-4 space-y-4">
                      {tujuan.indikatorList.map((indTuj, itIdx) => (
                        <div
                          key={indTuj.id}
                          className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-zinc-900 p-4 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-zinc-200 dark:border-zinc-800">
                            <div>
                              <span className="text-[11px] font-mono font-bold text-amber-700 dark:text-amber-400">
                                INDIKATOR TUJUAN {itIdx + 1}
                              </span>
                              <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
                                {indTuj.nama}
                              </div>
                            </div>
                            <div className="text-xs font-mono shrink-0">
                              <span className="text-zinc-500 dark:text-zinc-400">
                                Target {selectedYear}:{' '}
                              </span>
                              <strong className="text-amber-700 dark:text-amber-400">
                                {indTuj.targets[selectedYear] ?? '-'} {indTuj.satuan}
                              </strong>
                            </div>
                          </div>

                          {/* Sasaran -> Indikator Sasaran / IKU -> Program */}
                          <div className="space-y-3">
                            {indTuj.sasarans.map((sasaran) => {
                              const isSasaranExpanded = expandedSasarans.has(sasaran.id);
                              const childProgKodes = Array.from(
                                new Set(
                                  sasaran.indikatorList.flatMap((i) => i.programKodes || [])
                                )
                              );
                              const childPrograms = childProgKodes
                                .map((pk) => filteredByKode.get(pk))
                                .filter((p): p is RenstraProgram => Boolean(p));

                              return (
                                <div
                                  key={sasaran.id}
                                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/60 overflow-hidden"
                                >
                                  <div className="p-3.5 bg-stone-100 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                    <div className="flex items-start gap-2.5">
                                      <button
                                        type="button"
                                        onClick={() => toggleSasaran(sasaran.id)}
                                        aria-expanded={isSasaranExpanded}
                                        className="min-w-8 min-h-8 inline-flex items-center justify-center rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 shrink-0"
                                      >
                                        {isSasaranExpanded ? (
                                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                                        ) : (
                                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                                        )}
                                      </button>
                                      <div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300">
                                            SASARAN {sasaran.kode}
                                          </span>
                                          <span className="text-xs font-mono font-bold text-zinc-600 dark:text-zinc-400">
                                            {formatRupiah(sasaran.pagu[selectedYear] || 0)}
                                          </span>
                                        </div>
                                        <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mt-1">
                                          {sasaran.nama}
                                        </h3>
                                      </div>
                                    </div>

                                    {onEditSasaran && (
                                      <button
                                        type="button"
                                        onClick={() => onEditSasaran(sasaran)}
                                        className="min-h-8 px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 hover:bg-amber-700 hover:text-white text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1 shrink-0"
                                      >
                                        <Edit3 className="w-3 h-3" aria-hidden="true" />
                                        <span>Edit Sasaran &amp; IKU</span>
                                      </button>
                                    )}
                                  </div>

                                  {isSasaranExpanded && (
                                    <div className="p-3.5 space-y-3">
                                      {/* IKU Sasaran List */}
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        {sasaran.indikatorList.map((indSas) => (
                                          <div
                                            key={indSas.id}
                                            className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs flex items-start justify-between gap-2"
                                          >
                                            <div>
                                              <div className="flex items-center gap-1.5 flex-wrap">
                                                {indSas.isIKU && (
                                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-700 text-white">
                                                    IKU RENSTRA
                                                  </span>
                                                )}
                                                <span className="font-bold text-zinc-900 dark:text-zinc-100">
                                                  {indSas.nama}
                                                </span>
                                              </div>
                                              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                                                Program: {indSas.programKodes.join(', ') || '-'}
                                              </div>
                                            </div>
                                            <div className="font-mono font-bold text-amber-700 dark:text-amber-400 shrink-0">
                                              {indSas.targets[selectedYear] ?? '-'} {indSas.satuan}
                                            </div>
                                          </div>
                                        ))}
                                      </div>

                                      {/* Child Programs */}
                                      {childPrograms.length > 0 && (
                                        <div className="space-y-3 pt-1">
                                          {childPrograms.map((prog) => renderProgramArticle(prog))}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            });
          })()}
        </div>
      )}
    </div>
  );
};
