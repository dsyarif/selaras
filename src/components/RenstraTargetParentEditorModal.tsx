/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  RenstraIndikatorProgram,
  RenstraIndikatorSasaran,
  RenstraIndikatorTujuan,
  RenstraKegiatan,
  RenstraProgram,
  RenstraSasaran,
  RenstraTujuan,
} from '../types/renstra';
import { RENSTRA_YEARS } from '../utils/cascadingRenstraData';
import { ModalPortal } from './ModalPortal';
import { X, Save, Edit3, Plus, Trash2 } from 'lucide-react';

interface EditTujuanModalProps {
  mode: 'tujuan';
  tujuan: RenstraTujuan;
  renstraYears?: number[];
  onClose: () => void;
  onSaveTujuan: (updatedTujuan: RenstraTujuan) => void;
}

interface EditSasaranModalProps {
  mode: 'sasaran';
  sasaran: RenstraSasaran;
  programs: RenstraProgram[];
  renstraYears?: number[];
  onClose: () => void;
  onSaveSasaran: (updatedSasaran: RenstraSasaran) => void;
}

interface EditProgramModalProps {
  mode: 'program';
  program: RenstraProgram;
  renstraYears?: number[];
  onClose: () => void;
  onSaveProgram: (updatedProgram: RenstraProgram) => void;
}

interface EditKegiatanModalProps {
  mode: 'kegiatan';
  kegiatan: RenstraKegiatan;
  renstraYears?: number[];
  onClose: () => void;
  onSaveKegiatan: (updatedKegiatan: RenstraKegiatan) => void;
}

type RenstraTargetParentEditorModalProps =
  | EditTujuanModalProps
  | EditSasaranModalProps
  | EditProgramModalProps
  | EditKegiatanModalProps;

export const RenstraTargetParentEditorModal: React.FC<RenstraTargetParentEditorModalProps> = (
  props
) => {
  if (props.mode === 'tujuan') {
    return <TujuanTargetEditor {...props} />;
  }
  if (props.mode === 'sasaran') {
    return <SasaranTargetEditor {...props} />;
  }
  if (props.mode === 'program') {
    return <ProgramTargetEditor {...props} />;
  }
  return <KegiatanTargetEditor {...props} />;
};

const TujuanTargetEditor: React.FC<EditTujuanModalProps> = ({
  tujuan,
  renstraYears = [...RENSTRA_YEARS],
  onClose,
  onSaveTujuan,
}) => {
  const [nama, setNama] = useState(tujuan.nama);
  const [deskripsi, setDeskripsi] = useState(tujuan.deskripsi || '');
  const [indikatorList, setIndikatorList] = useState<RenstraIndikatorTujuan[]>(() =>
    JSON.parse(JSON.stringify(tujuan.indikatorList))
  );

  const handleIndFieldChange = (
    idx: number,
    field: 'nama' | 'satuan' | 'baseline2024',
    val: string
  ) => {
    setIndikatorList((prev) =>
      prev.map((ind, i) => (i === idx ? { ...ind, [field]: val } : ind))
    );
  };

  const handleIndTargetChange = (idx: number, yr: number, val: string) => {
    setIndikatorList((prev) =>
      prev.map((ind, i) => {
        if (i !== idx) return ind;
        return {
          ...ind,
          targets: {
            ...ind.targets,
            [yr]: val === '' ? '' : isNaN(Number(val)) ? val : Number(val),
          },
        };
      })
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveTujuan({
      ...tujuan,
      nama: nama.trim() || tujuan.nama,
      deskripsi: deskripsi.trim(),
      indikatorList,
    });
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      ariaLabelledBy="edit-tujuan-title"
    >
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-mono text-amber-300 font-bold">
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>EDIT TUJUAN &amp; INDIKATOR TUJUAN ({tujuan.kode})</span>
          </div>
          <h3 id="edit-tujuan-title" className="text-base font-bold text-white truncate mt-0.5">
            {tujuan.nama}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup dialog"
          className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <form
        id="edit-tujuan-target-form"
        onSubmit={handleSubmit}
        className="p-5 overflow-y-auto space-y-5 text-xs bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-zinc-800 dark:text-zinc-200 mb-1">
              Nomenklatur Tujuan Perangkat Daerah
            </label>
            <input
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-zinc-800 dark:text-zinc-200 mb-1">
              Keterangan / Deskripsi Tujuan
            </label>
            <input
              type="text"
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="font-bold text-zinc-800 dark:text-zinc-200 border-b border-zinc-200 dark:border-zinc-800 pb-2">
            Daftar Indikator Tujuan &amp; Proyeksi Target 2025–2030 ({indikatorList.length} Indikator)
          </div>

          {indikatorList.map((ind, idx) => (
            <div
              key={ind.id}
              className="p-4 rounded-xl bg-stone-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 space-y-3"
            >
              <div className="text-[11px] font-mono font-bold text-amber-800 dark:text-amber-300">
                INDIKATOR TUJUAN #{idx + 1} · Membawahi {ind.sasarans.length} Sasaran
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Rumusan Indikator Tujuan
                  </label>
                  <input
                    type="text"
                    required
                    value={ind.nama}
                    onChange={(e) => handleIndFieldChange(idx, 'nama', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Satuan
                  </label>
                  <input
                    type="text"
                    required
                    value={ind.satuan}
                    onChange={(e) => handleIndFieldChange(idx, 'satuan', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Baseline 2024
                  </label>
                  <input
                    type="text"
                    value={ind.baseline2024 ?? ''}
                    onChange={(e) => handleIndFieldChange(idx, 'baseline2024', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
                {renstraYears.map((yr) => (
                  <div key={yr}>
                    <label className="block text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400 mb-1">
                      Target {yr}
                    </label>
                    <input
                      type="text"
                      value={ind.targets[yr] ?? ''}
                      onChange={(e) => handleIndTargetChange(idx, yr, e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono font-bold"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </form>

      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 text-xs shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-bold"
        >
          Batal
        </button>
        <button
          type="submit"
          form="edit-tujuan-target-form"
          className="min-h-10 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold inline-flex items-center gap-1.5"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>Simpan Target Tujuan</span>
        </button>
      </div>
    </ModalPortal>
  );
};

const SasaranTargetEditor: React.FC<EditSasaranModalProps> = ({
  sasaran,
  programs,
  renstraYears = [...RENSTRA_YEARS],
  onClose,
  onSaveSasaran,
}) => {
  const [nama, setNama] = useState(sasaran.nama);
  const [indikatorList, setIndikatorList] = useState<RenstraIndikatorSasaran[]>(() =>
    JSON.parse(JSON.stringify(sasaran.indikatorList))
  );

  const handleIndFieldChange = (
    idx: number,
    field: 'nama' | 'satuan' | 'baseline2024',
    val: string
  ) => {
    setIndikatorList((prev) =>
      prev.map((ind, i) => (i === idx ? { ...ind, [field]: val } : ind))
    );
  };

  const handleToggleIKU = (idx: number) => {
    setIndikatorList((prev) =>
      prev.map((ind, i) => (i === idx ? { ...ind, isIKU: !ind.isIKU } : ind))
    );
  };

  const handleToggleProgramKode = (idx: number, kode: string) => {
    setIndikatorList((prev) =>
      prev.map((ind, i) => {
        if (i !== idx) return ind;
        const exists = ind.programKodes.includes(kode);
        return {
          ...ind,
          programKodes: exists
            ? ind.programKodes.filter((k) => k !== kode)
            : [...ind.programKodes, kode],
        };
      })
    );
  };

  const handleIndTargetChange = (idx: number, yr: number, val: string) => {
    setIndikatorList((prev) =>
      prev.map((ind, i) => {
        if (i !== idx) return ind;
        return {
          ...ind,
          targets: {
            ...ind.targets,
            [yr]: val === '' ? '' : isNaN(Number(val)) ? val : Number(val),
          },
        };
      })
    );
  };

  const handleAddIndikator = () => {
    const newId = `ind-sas-${sasaran.kode}-${Date.now()}`;
    setIndikatorList((prev) => [
      ...prev,
      {
        id: newId,
        level: 'indikator_sasaran',
        sasaranKode: sasaran.kode,
        sasaranNama: nama.trim() || sasaran.nama,
        nama: 'Indikator Sasaran / IKU Baru',
        satuan: 'Nilai',
        isIKU: true,
        baseline2024: 0,
        targets: { 2025: 0, 2026: 0, 2027: 0, 2028: 0, 2029: 0, 2030: 0 },
        pagu: { 2025: 0, 2026: 0, 2027: 0, 2028: 0, 2029: 0, 2030: 0 },
        programKodes: [],
      },
    ]);
  };

  const handleRemoveIndikator = (idx: number) => {
    if (indikatorList.length <= 1) return;
    setIndikatorList((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSasaran({
      ...sasaran,
      nama: nama.trim() || sasaran.nama,
      indikatorList,
    });
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      ariaLabelledBy="edit-sasaran-title"
    >
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-mono text-amber-300 font-bold">
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>EDIT SASARAN &amp; INDIKATOR SASARAN / IKU ({sasaran.kode})</span>
          </div>
          <h3 id="edit-sasaran-title" className="text-base font-bold text-white truncate mt-0.5">
            {sasaran.nama}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup dialog"
          className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <form
        id="edit-sasaran-target-form"
        onSubmit={handleSubmit}
        className="p-5 overflow-y-auto space-y-5 text-xs bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
      >
        <div>
          <label className="block text-xs font-bold text-zinc-800 dark:text-zinc-200 mb-1">
            Nomenklatur Sasaran Strategis Perangkat Daerah
          </label>
          <input
            type="text"
            required
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-semibold"
          />
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2">
            <div className="font-bold text-zinc-800 dark:text-zinc-200">
              Indikator Sasaran / IKU Renstra ({indikatorList.length} Indikator)
            </div>
            <button
              type="button"
              onClick={handleAddIndikator}
              className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tambah IKU</span>
            </button>
          </div>

          {indikatorList.map((ind, idx) => (
            <div
              key={ind.id}
              className="p-4 rounded-xl bg-stone-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-mono font-bold text-amber-800 dark:text-amber-300">
                  INDIKATOR SASARAN #{idx + 1}
                </span>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ind.isIKU}
                      onChange={() => handleToggleIKU(idx)}
                      className="rounded border-zinc-300 text-amber-700 focus:ring-amber-600"
                    />
                    <span>Tandai sebagai IKU Renstra</span>
                  </label>
                  {indikatorList.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveIndikator(idx)}
                      aria-label="Hapus indikator"
                      className="p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Rumusan Indikator Sasaran / IKU
                  </label>
                  <input
                    type="text"
                    required
                    value={ind.nama}
                    onChange={(e) => handleIndFieldChange(idx, 'nama', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Satuan
                  </label>
                  <input
                    type="text"
                    required
                    value={ind.satuan}
                    onChange={(e) => handleIndFieldChange(idx, 'satuan', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Baseline 2024
                  </label>
                  <input
                    type="text"
                    value={ind.baseline2024 ?? ''}
                    onChange={(e) => handleIndFieldChange(idx, 'baseline2024', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
                {renstraYears.map((yr) => (
                  <div key={yr}>
                    <label className="block text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400 mb-1">
                      Target {yr}
                    </label>
                    <input
                      type="text"
                      value={ind.targets[yr] ?? ''}
                      onChange={(e) => handleIndTargetChange(idx, yr, e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono font-bold"
                    />
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <div className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Program Pengampu Indikator Ini:
                </div>
                <div className="flex flex-wrap gap-2">
                  {programs.map((prog) => {
                    const checked = ind.programKodes.includes(prog.kode);
                    return (
                      <label
                        key={prog.kode}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                          checked
                            ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 font-semibold'
                            : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleProgramKode(idx, prog.kode)}
                          className="rounded border-zinc-300 text-amber-700 focus:ring-amber-600"
                        />
                        <span className="font-mono font-bold">{prog.kode}</span>
                        <span className="truncate max-w-[220px]">{prog.nama}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      </form>

      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 text-xs shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-bold"
        >
          Batal
        </button>
        <button
          type="submit"
          form="edit-sasaran-target-form"
          className="min-h-10 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold inline-flex items-center gap-1.5"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>Simpan Target Sasaran</span>
        </button>
      </div>
    </ModalPortal>
  );
};

const ProgramTargetEditor: React.FC<EditProgramModalProps> = ({
  program,
  renstraYears = [...RENSTRA_YEARS],
  onClose,
  onSaveProgram,
}) => {
  const [nama, setNama] = useState(program.nama);
  const [outcome, setOutcome] = useState(program.outcome);
  const [indikatorList, setIndikatorList] = useState<RenstraIndikatorProgram[]>(() =>
    JSON.parse(JSON.stringify(program.indikatorList))
  );

  const handleIndFieldChange = (
    idx: number,
    field: 'nama' | 'satuan' | 'baseline2024',
    val: string
  ) => {
    setIndikatorList((prev) =>
      prev.map((ind, i) => (i === idx ? { ...ind, [field]: val } : ind))
    );
  };

  const handleIndTargetChange = (idx: number, yr: number, val: string) => {
    setIndikatorList((prev) =>
      prev.map((ind, i) => {
        if (i !== idx) return ind;
        return {
          ...ind,
          targets: {
            ...ind.targets,
            [yr]: val === '' ? '' : isNaN(Number(val)) ? val : Number(val),
          },
        };
      })
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProgram({
      ...program,
      nama: nama.trim() || program.nama,
      outcome: outcome.trim() || program.outcome,
      indikatorList,
    });
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      ariaLabelledBy="edit-program-target-title"
    >
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-700 flex items-center justify-center text-white shrink-0">
            <Edit3 className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-mono text-amber-300 font-bold">
              {program.kode} · PROGRAM
            </div>
            <h2 id="edit-program-target-title" className="text-base font-bold text-zinc-100 truncate">
              Edit Indikator &amp; Target Program (2025-2030)
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup dialog"
          className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <form
        id="edit-program-target-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1">
              Nama Program
            </label>
            <input
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div>
            <label className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1">
              Outcome Program
            </label>
            <input
              type="text"
              required
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="font-bold text-zinc-900 dark:text-zinc-100">
            Daftar Indikator Program &amp; Target Tahunan ({indikatorList.length} Indikator)
          </div>

          {indikatorList.map((ind, idx) => (
            <div
              key={ind.id}
              className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Indikator Program #{idx + 1}
                  </label>
                  <input
                    type="text"
                    required
                    value={ind.nama}
                    onChange={(e) => handleIndFieldChange(idx, 'nama', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Satuan
                  </label>
                  <input
                    type="text"
                    required
                    value={ind.satuan}
                    onChange={(e) => handleIndFieldChange(idx, 'satuan', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Baseline 2024
                  </label>
                  <input
                    type="text"
                    value={ind.baseline2024 ?? ''}
                    onChange={(e) => handleIndFieldChange(idx, 'baseline2024', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
                {renstraYears.map((yr) => (
                  <div key={yr}>
                    <label className="block text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400 mb-1">
                      Target {yr}
                    </label>
                    <input
                      type="text"
                      value={ind.targets[yr] ?? ''}
                      onChange={(e) => handleIndTargetChange(idx, yr, e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono font-bold"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </form>

      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 text-xs shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-bold"
        >
          Batal
        </button>
        <button
          type="submit"
          form="edit-program-target-form"
          className="min-h-10 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold inline-flex items-center gap-1.5"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>Simpan Target Program</span>
        </button>
      </div>
    </ModalPortal>
  );
};

const KegiatanTargetEditor: React.FC<EditKegiatanModalProps> = ({
  kegiatan,
  renstraYears = [...RENSTRA_YEARS],
  onClose,
  onSaveKegiatan,
}) => {
  const [nama, setNama] = useState(kegiatan.nama);
  const [outcomeOutput, setOutcomeOutput] = useState(
    kegiatan.outcomeOutput || kegiatan.indikator
  );
  const [indikator, setIndikator] = useState(kegiatan.indikator);
  const [satuan, setSatuan] = useState(kegiatan.satuan);
  const [baselineTarget, setBaselineTarget] = useState<string>(
    String(kegiatan.baseline2024?.target ?? '')
  );
  const [targets, setTargets] = useState<Record<number, number | string>>({
    ...kegiatan.targets,
  });

  const handleTargetChange = (yr: number, val: string) => {
    setTargets((prev) => ({
      ...prev,
      [yr]: val === '' ? '' : isNaN(Number(val)) ? val : Number(val),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKegiatan({
      ...kegiatan,
      nama: nama.trim() || kegiatan.nama,
      outcomeOutput: outcomeOutput.trim() || kegiatan.outcomeOutput,
      indikator: indikator.trim() || kegiatan.indikator,
      satuan: satuan.trim() || kegiatan.satuan,
      baseline2024: {
        ...kegiatan.baseline2024,
        target: isNaN(Number(baselineTarget)) ? baselineTarget : Number(baselineTarget),
      },
      targets,
    });
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      ariaLabelledBy="edit-kegiatan-target-title"
    >
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-700 flex items-center justify-center text-white shrink-0">
            <Edit3 className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-mono text-amber-300 font-bold">
              {kegiatan.kode} · KEGIATAN
            </div>
            <h2 id="edit-kegiatan-target-title" className="text-base font-bold text-zinc-100 truncate">
              Edit Indikator &amp; Target Kegiatan (2025-2030)
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup dialog"
          className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <form
        id="edit-kegiatan-target-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
      >
        <div>
          <label className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1">
            Nama Kegiatan
          </label>
          <input
            type="text"
            required
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100"
          />
        </div>

        <div>
          <label className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1">
            Output Kegiatan
          </label>
          <input
            type="text"
            required
            value={outcomeOutput}
            onChange={(e) => setOutcomeOutput(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1">
              Indikator Kegiatan
            </label>
            <input
              type="text"
              required
              value={indikator}
              onChange={(e) => setIndikator(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div>
            <label className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1">
              Satuan
            </label>
            <input
              type="text"
              required
              value={satuan}
              onChange={(e) => setSatuan(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono"
            />
          </div>
        </div>

        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-zinc-900 dark:text-zinc-100">
              Target Kinerja Kegiatan (2025-2030)
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-zinc-500">Baseline 2024:</span>
              <input
                type="text"
                value={baselineTarget}
                onChange={(e) => setBaselineTarget(e.target.value)}
                className="w-20 px-2 py-1 rounded bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 font-mono text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            {renstraYears.map((yr) => (
              <div key={yr}>
                <label className="block text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400 mb-1">
                  Target {yr}
                </label>
                <input
                  type="text"
                  value={targets[yr] ?? ''}
                  onChange={(e) => handleTargetChange(yr, e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono font-bold"
                />
              </div>
            ))}
          </div>
        </div>
      </form>

      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 text-xs shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-bold"
        >
          Batal
        </button>
        <button
          type="submit"
          form="edit-kegiatan-target-form"
          className="min-h-10 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold inline-flex items-center gap-1.5"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>Simpan Target Kegiatan</span>
        </button>
      </div>
    </ModalPortal>
  );
};
