/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { RenstraSubkegiatan } from '../types/renstra';
import { formatRupiah, RENSTRA_YEARS } from '../utils/cascadingRenstraData';
import { ModalPortal } from './ModalPortal';
import { X, Save, Edit3 } from 'lucide-react';

interface RenstraEditorModalProps {
  subkegiatan: RenstraSubkegiatan;
  renstraYears?: number[];
  onClose: () => void;
  onSave: (updated: RenstraSubkegiatan) => void;
}

export const RenstraEditorModal: React.FC<RenstraEditorModalProps> = ({
  subkegiatan,
  renstraYears = [...RENSTRA_YEARS],
  onClose,
  onSave,
}) => {
  const [nama, setNama] = useState(subkegiatan.nama);
  const [outcomeOutput, setOutcomeOutput] = useState(
    subkegiatan.outcomeOutput || subkegiatan.indikator
  );
  const [indikator, setIndikator] = useState(subkegiatan.indikator);
  const [satuan, setSatuan] = useState(subkegiatan.satuan);

  const [targets, setTargets] = useState<Record<number, number | string>>({
    ...subkegiatan.targets,
  });

  const [pagu, setPagu] = useState<Record<number, number>>({
    ...subkegiatan.pagu,
  });

  const handleTargetChange = (yr: number, val: string) => {
    setTargets((prev) => ({
      ...prev,
      [yr]: isNaN(Number(val)) ? val : Number(val),
    }));
  };

  const handlePaguChange = (yr: number, val: string) => {
    const cleanNumeric = val.replace(/[^\d]/g, '');
    const num = cleanNumeric === '' ? 0 : Number(cleanNumeric);
    setPagu((prev) => ({
      ...prev,
      [yr]: num,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: RenstraSubkegiatan = {
      ...subkegiatan,
      nama,
      outcomeOutput,
      indikator,
      satuan,
      targets,
      pagu,
    };
    onSave(updated);
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      ariaLabelledBy="edit-subkegiatan-title"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-start justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-700 flex items-center justify-center text-white shrink-0 shadow-xs">
            <Edit3 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="bg-amber-500/20 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded font-bold">
                {subkegiatan.kode}
              </span>
              <span className="text-zinc-300 font-bold">SUBKEGIATAN RENSTRA</span>
            </div>
            <h2
              id="edit-subkegiatan-title"
              className="text-base sm:text-lg font-bold text-zinc-100 mt-0.5 truncate"
            >
              Edit Target, Output &amp; Pagu Subkegiatan
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup dialog edit subkegiatan"
          className="min-w-10 min-h-10 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 shrink-0 transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Form Body */}
      <form id="edit-subkegiatan-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
        <div>
          <label
            htmlFor="edit-sub-nama"
            className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1"
          >
            Uraian Nomenklatur Subkegiatan:
          </label>
          <input
            id="edit-sub-nama"
            type="text"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            className="min-h-10 w-full p-2.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium"
            required
          />
        </div>

        <div>
          <label
            htmlFor="edit-sub-output"
            className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1"
          >
            Output Subkegiatan:
          </label>
          <input
            id="edit-sub-output"
            type="text"
            value={outcomeOutput}
            onChange={(e) => setOutcomeOutput(e.target.value)}
            className="min-h-10 w-full p-2.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="edit-sub-indikator"
              className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1"
            >
              Indikator Kinerja Subkegiatan:
            </label>
            <input
              id="edit-sub-indikator"
              type="text"
              value={indikator}
              onChange={(e) => setIndikator(e.target.value)}
              className="min-h-10 w-full p-2.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium"
              required
            />
          </div>

          <div>
            <label
              htmlFor="edit-sub-satuan"
              className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1"
            >
              Satuan Pengukuran:
            </label>
            <input
              id="edit-sub-satuan"
              type="text"
              value={satuan}
              onChange={(e) => setSatuan(e.target.value)}
              className="min-h-10 w-full p-2.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium"
              required
            />
          </div>
        </div>

        {/* Multi-Year Target & Pagu Inputs */}
        <div>
          <div className="font-bold text-zinc-900 dark:text-zinc-100 mb-2 flex flex-wrap items-center justify-between gap-2">
            <span>
              Proyeksi Target Fisik &amp; Pagu Anggaran ({renstraYears[0]}-
              {renstraYears[renstraYears.length - 1]}):
            </span>
            <span className="text-[11px] text-zinc-600 dark:text-zinc-400 font-medium">
              Baseline {(renstraYears[0] ?? 2025) - 1}: {subkegiatan.baseline2024.target}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {renstraYears.map((yr) => (
              <div
                key={yr}
                className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 space-y-2.5"
              >
                <div className="font-bold text-xs text-amber-700 dark:text-amber-400 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-1.5">
                  <span>Tahun Anggaran {yr}</span>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-800 dark:text-zinc-200 font-bold">
                    {formatRupiah(pagu[yr] || 0)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor={`edit-target-${yr}`}
                      className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Target Fisik ({satuan}):
                    </label>
                    <input
                      id={`edit-target-${yr}`}
                      type="text"
                      value={targets[yr] ?? ''}
                      onChange={(e) => handleTargetChange(yr, e.target.value)}
                      className="min-h-10 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-xs font-mono text-zinc-900 dark:text-zinc-100 font-bold"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`edit-pagu-${yr}`}
                      className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Pagu Belanja (Rp):
                    </label>
                    <input
                      id={`edit-pagu-${yr}`}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={pagu[yr] ?? 0}
                      onChange={(e) => handlePaguChange(yr, e.target.value)}
                      className="min-h-10 w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-xs font-mono text-zinc-900 dark:text-zinc-100 font-bold"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </form>

      {/* Footer Actions */}
      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2 text-xs shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-700 font-bold transition-colors"
        >
          Batal
        </button>
        <button
          type="submit"
          form="edit-subkegiatan-form"
          className="min-h-10 px-4 py-2 rounded-lg font-bold text-white bg-amber-700 hover:bg-amber-800 transition-all duration-150 active:scale-95 shadow-xs inline-flex items-center gap-1.5"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>Simpan &amp; Akumulasi Otomatis</span>
        </button>
      </div>
    </ModalPortal>
  );
};
