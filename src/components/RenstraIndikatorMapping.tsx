import React, { useState } from 'react';
import { RenstraProgram } from '../types/renstra';
import { formatRupiah, formatRupiahJuta, RENSTRA_YEARS } from '../utils/cascadingRenstraData';
import {
  Target,
  FolderKanban,
} from 'lucide-react';

interface RenstraIndikatorMappingProps {
  programs: RenstraProgram[];
  selectedYear: number;
}

export const RenstraIndikatorMapping: React.FC<RenstraIndikatorMappingProps> = ({
  programs,
  selectedYear,
}) => {
  const [selectedProgramKode, setSelectedProgramKode] = useState<string>(programs[0]?.kode || '5.03.01');

  const currentProgram = programs.find((p) => p.kode === selectedProgramKode) || programs[0];

  if (!currentProgram) return null;

  const totalProgramPagu = currentProgram.pagu[selectedYear] || 1;

  return (
    <div className="space-y-4">
      {/* Program Selector Cards */}
      <section
        role="group"
        aria-label="Pilih Program Renstra"
        className="grid grid-cols-1 md:grid-cols-3 gap-3"
      >
        {programs.map((prog) => {
          const isSelected = prog.kode === selectedProgramKode;
          return (
            <button
              key={prog.kode}
              type="button"
              onClick={() => setSelectedProgramKode(prog.kode)}
              aria-pressed={isSelected}
              className={`min-h-11 p-4 rounded-xl border text-left transition-all duration-150 flex flex-col justify-between active:scale-[0.99] ${
                isSelected
                  ? 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-600 dark:border-amber-500 shadow-xs ring-1 ring-amber-600'
                  : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/80'
              }`}
            >
              <div className="w-full">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-mono font-bold text-zinc-700 dark:text-zinc-300">
                    {prog.kode}
                  </span>
                  <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                    {prog.indikatorList.length} Indikator Outcome
                  </span>
                </div>
                <div className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100 line-clamp-2">
                  {prog.nama}
                </div>
              </div>
              <div className="text-[11px] font-mono font-medium text-zinc-600 dark:text-zinc-400 mt-2 pt-2 border-t border-zinc-200/80 dark:border-zinc-800 w-full">
                Pagu {selectedYear}: {formatRupiahJuta(prog.pagu[selectedYear])}
              </div>
            </button>
          );
        })}
      </section>

      {/* Program Summary Card */}
      <section className="bg-zinc-950 text-white p-5 rounded-xl border border-zinc-800 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="text-xs font-mono font-bold text-amber-400">
              PROGRAM STRATEGIS TERPILIH
            </div>
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight mt-0.5 text-white">
              {currentProgram.kode} - {currentProgram.nama}
            </h2>
            <p className="text-xs text-zinc-300 mt-1">
              Outcome: <em>&ldquo;{currentProgram.outcome}&rdquo;</em>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs shrink-0 font-mono">
            <div>
              <span className="text-zinc-400 block text-[11px]">Total Indikator:</span>
              <span className="text-base font-extrabold text-white">
                {currentProgram.indikatorList.length} Outcome
              </span>
            </div>
            <div className="border-l border-zinc-800 pl-6 text-left md:text-right">
              <span className="text-zinc-400 block text-[11px]">Total Pagu ({selectedYear}):</span>
              <span className="text-base font-extrabold tabular-nums text-amber-400">
                {formatRupiah(currentProgram.pagu[selectedYear])}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Mapping Cards per Indikator */}
      <div className="space-y-4">
        {currentProgram.indikatorList.map((indikator, idx) => {
          const indikatorPagu = indikator.pagu[selectedYear];
          const sharePercent = totalProgramPagu > 0 ? ((indikatorPagu / totalProgramPagu) * 100).toFixed(1) : '0';

          return (
            <article
              key={indikator.id}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs transition-shadow duration-200 hover:shadow-md"
            >
              {/* Indikator Card Header */}
              <div className="p-4 sm:p-5 bg-zinc-50 dark:bg-zinc-800/40 border-b border-zinc-200 dark:border-zinc-800 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-600 text-white font-bold text-xs flex items-center justify-center shrink-0 font-mono shadow-xs">
                    #{idx + 1}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-amber-800 dark:text-amber-400 uppercase tracking-wider">
                        INDIKATOR OUTCOME PROGRAM
                      </span>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400" aria-hidden="true">·</span>
                      <span className="text-xs font-mono font-medium text-zinc-600 dark:text-zinc-300">
                        {indikator.kegiatans.length} Kegiatan Membawahi
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-zinc-900 dark:text-zinc-100 mt-0.5">
                      {indikator.nama}
                    </h3>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 dark:text-zinc-400 mt-1 font-medium">
                      <span>Satuan: <strong>{indikator.satuan}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span>Baseline 2024: <strong>{indikator.baseline2024}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-700 dark:text-amber-400 font-bold">
                        Target {selectedYear}: {indikator.targets[selectedYear]} {indikator.satuan}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-left md:text-right text-xs font-mono shrink-0 pl-11 md:pl-0">
                  <div className="text-sm font-extrabold tabular-nums text-zinc-900 dark:text-zinc-100">
                    {formatRupiah(indikatorPagu)}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {sharePercent}% dari Total Program
                  </div>
                </div>
              </div>

              {/* Target Multi-Year Trajectory Strip */}
              <div className="p-3.5 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                <span className="font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                  <span>Lintasan Target Renstra (2025-2030):</span>
                </span>
                <div className="flex flex-wrap items-center gap-2 font-mono">
                  {RENSTRA_YEARS.map((yr) => (
                    <div
                      key={yr}
                      className={`px-2.5 py-1 rounded-md text-[11px] border transition-all duration-150 ${
                        yr === selectedYear
                          ? 'bg-amber-600 text-white border-amber-600 font-bold shadow-xs'
                          : 'bg-zinc-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      {yr}: <strong>{indikator.targets[yr]}</strong>
                    </div>
                  ))}
                </div>
              </div>

              {/* Connected Kegiatan & Subkegiatan List */}
              <div className="p-4 sm:p-5 space-y-4">
                <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" aria-hidden="true" />
                  <span>Kegiatan-Kegiatan Penunjang Indikator #{idx + 1}:</span>
                </div>

                <div className="grid grid-cols-1 gap-3.5">
                  {indikator.kegiatans.map((kegiatan) => (
                    <div
                      key={kegiatan.id}
                      className="border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 bg-zinc-50/50 dark:bg-zinc-900/50 transition-all duration-150 hover:border-zinc-300"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-zinc-800">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded">
                              {kegiatan.kode}
                            </span>
                            <h4 className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                              {kegiatan.nama}
                            </h4>
                          </div>
                          <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 font-medium">
                            Output: <em>&ldquo;{kegiatan.outcomeOutput}&rdquo;</em>
                          </div>
                          <div className="text-xs text-zinc-800 dark:text-zinc-200 mt-0.5 font-medium">
                            Indikator: <strong>{kegiatan.indikator}</strong> (Target {selectedYear}:{' '}
                            {kegiatan.targets[selectedYear]} {kegiatan.satuan})
                          </div>
                        </div>

                        <div className="text-left sm:text-right text-xs font-mono shrink-0 sm:pl-4 sm:border-l sm:border-zinc-200 sm:dark:border-zinc-800">
                          <span className="text-sm font-extrabold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatRupiah(kegiatan.pagu[selectedYear])}
                          </span>
                        </div>
                      </div>

                      {/* Subkegiatan Breakdown */}
                      <div className="mt-3 pt-1">
                        <div className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 mb-2">
                          Rincian Subkegiatan ({selectedYear}):
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                          {kegiatan.subkegiatans.map((sub) => (
                            <div
                              key={sub.id}
                              className="p-3 rounded-lg bg-white dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700/80 flex items-start justify-between gap-2 transition-all duration-150 hover:border-zinc-300"
                            >
                              <div className="flex-1">
                                <div className="font-mono text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                                  {sub.kode}
                                </div>
                                <div className="font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
                                  {sub.nama}
                                </div>
                                <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 font-medium">
                                  Target: {sub.targets[selectedYear]} {sub.satuan}
                                </div>
                              </div>
                              <div className="text-right font-mono font-extrabold tabular-nums text-zinc-900 dark:text-zinc-100 shrink-0">
                                {formatRupiah(sub.pagu[selectedYear])}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
