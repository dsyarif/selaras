/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  X,
  Plus,
  Search,
  Save,
  CheckSquare,
  Square,
} from 'lucide-react';
import {
  RenjaDatabaseState,
  RenjaSubkegiatanRecord,
  RenjaTahapanType,
  RenstraProgram,
} from '../types/renstra';
import { MasterBidang, MasterPegawai } from '../types/master';
import { formatRupiah } from '../utils/cascadingRenstraData';
import {
  DEFAULT_RKO_SUMBER_DANA_OPTIONS,
  formatSumberDanaComma,
  parseSumberDanaString,
  toggleSumberDanaToken,
} from '../utils/dokumenRkoData';
import { makeRenjaRecordKey } from '../utils/renjaData';
import { ModalPortal } from './ModalPortal';

interface RenjaAddFromRenstraModalProps {
  tahapan: RenjaTahapanType;
  selectedYear: number;
  programs: RenstraProgram[];
  renjaState: RenjaDatabaseState;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  onSaveRecord: (tahapan: RenjaTahapanType, updatedRecord: RenjaSubkegiatanRecord) => void;
  onClose: () => void;
}

interface CatalogSubItem {
  kode: string;
  nama: string;
  outputSubkegiatan: string;
  indikator: string;
  satuan: string;
  renstraTarget: number | string;
  renstraPagu: number;
  penetapanPagu: number;
  currentPagu: number;
  sumberDana: string;
  bidangId: string;
  pengampuNips: string[];
  kegiatanNama: string;
}

export const RenjaAddFromRenstraModal: React.FC<RenjaAddFromRenstraModalProps> = ({
  tahapan,
  selectedYear,
  programs,
  renjaState,
  bidangList,
  pegawaiList,
  onSaveRecord,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'zero_penetapan' | 'zero_current' | 'all'>(
    tahapan === 'Perubahan' ? 'zero_penetapan' : 'zero_current'
  );

  const [selectedKode, setSelectedKode] = useState<string>('');
  const [targetVal, setTargetVal] = useState<string>('');
  const [paguVal, setPaguVal] = useState<number>(0);
  const [sumberDanaVal, setSumberDanaVal] = useState<string>('DAU');
  const [bidangId, setBidangId] = useState<string>('');
  const [pengampuNips, setPengampuNips] = useState<string[]>([]);
  const [pegawaiSearch, setPegawaiSearch] = useState<string>('');
  const [outputVal, setOutputVal] = useState<string>('');

  const catalogItems = useMemo<CatalogSubItem[]>(() => {
    const list: CatalogSubItem[] = [];
    const activeMap = tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;

    programs.forEach((prog) => {
      prog.indikatorList.forEach((ind) => {
        ind.kegiatans.forEach((keg) => {
          keg.subkegiatans.forEach((sub) => {
            const key = makeRenjaRecordKey(selectedYear, sub.kode);
            const penRec = renjaState.penetapan[key];
            const curRec = activeMap[key];

            const existingNips =
              curRec?.pengampuNips && curRec.pengampuNips.length > 0
                ? curRec.pengampuNips
                : curRec?.pengampuNip
                ? [curRec.pengampuNip]
                : [];

            list.push({
              kode: sub.kode,
              nama: sub.nama,
              outputSubkegiatan: curRec?.outputSubkegiatan || sub.outcomeOutput || sub.indikator,
              indikator: sub.indikator,
              satuan: sub.satuan,
              renstraTarget: sub.targets[selectedYear] ?? 0,
              renstraPagu: sub.pagu[selectedYear] || 0,
              penetapanPagu: penRec?.pagu ?? 0,
              currentPagu: curRec?.pagu ?? 0,
              sumberDana: curRec?.sumberDana || 'DAU',
              bidangId: curRec?.bidangId || '',
              pengampuNips: existingNips,
              kegiatanNama: keg.nama,
            });
          });
        });
      });
    });

    return list;
  }, [programs, renjaState, selectedYear, tahapan]);

  const filteredCatalog = useMemo(() => {
    return catalogItems.filter((item) => {
      if (filterMode === 'zero_penetapan' && item.penetapanPagu > 0) return false;
      if (filterMode === 'zero_current' && item.currentPagu > 0) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.kode.toLowerCase().includes(q) ||
          item.nama.toLowerCase().includes(q) ||
          item.kegiatanNama.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalogItems, filterMode, searchQuery]);

  const selectedItem = catalogItems.find((c) => c.kode === selectedKode) || null;

  const handleSelectItem = (item: CatalogSubItem) => {
    setSelectedKode(item.kode);
    setTargetVal(String(item.renstraTarget || 1));
    setPaguVal(item.renstraPagu || 0);
    setSumberDanaVal(item.sumberDana || 'DAU');
    setBidangId(item.bidangId || '');
    setPengampuNips(item.pengampuNips || []);
    setOutputVal(item.outputSubkegiatan);
  };

  const togglePengampuNip = (nip: string) => {
    setPengampuNips((prev) =>
      prev.includes(nip) ? prev.filter((item) => item !== nip) : [...prev, nip]
    );
  };

  const filteredPegawai = pegawaiList.filter((p) => {
    if (!pegawaiSearch.trim()) return true;
    const q = pegawaiSearch.toLowerCase();
    return (
      p.nama.toLowerCase().includes(q) ||
      p.nip.toLowerCase().includes(q) ||
      p.jabatan.toLowerCase().includes(q)
    );
  });

  const handleCommitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;

    const key = makeRenjaRecordKey(selectedYear, selectedItem.kode);
    const updatedRecord: RenjaSubkegiatanRecord = {
      key,
      year: selectedYear,
      subkegiatanKode: selectedItem.kode,
      nama: selectedItem.nama,
      outputSubkegiatan: outputVal.trim() || selectedItem.outputSubkegiatan,
      indikator: selectedItem.indikator,
      satuan: selectedItem.satuan,
      target: isNaN(Number(targetVal.replace(/,/g, '.')))
        ? targetVal.replace(/,/g, '.')
        : Number(targetVal.replace(/,/g, '.')),
      pagu: Number(paguVal) || 0,
      sumberDana:
        formatSumberDanaComma(parseSumberDanaString(sumberDanaVal)) || 'DAU',
      bidangId,
      pengampuNip: pengampuNips[0] || '',
      pengampuNips,
      catatan: '',
    };

    onSaveRecord(tahapan, updatedRecord);
    onClose();
  };

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      ariaLabelledBy="add-from-renstra-title"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-700 flex items-center justify-center text-white shrink-0">
            <Plus className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 id="add-from-renstra-title" className="text-base font-bold text-zinc-100 truncate">
              Pilih Sub Kegiatan dari Renstra ({tahapan} {selectedYear})
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="px-5 py-3 bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {tahapan === 'Perubahan' && (
            <button
              type="button"
              onClick={() => setFilterMode('zero_penetapan')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                filterMode === 'zero_penetapan'
                  ? 'bg-amber-700 text-white'
                  : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-300 dark:border-zinc-700'
              }`}
            >
              Rp 0 di Penetapan ({catalogItems.filter((c) => c.penetapanPagu === 0).length})
            </button>
          )}

          <button
            type="button"
            onClick={() => setFilterMode('zero_current')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
              filterMode === 'zero_current'
                ? 'bg-amber-700 text-white'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-300 dark:border-zinc-700'
            }`}
          >
            Rp 0 di {tahapan} ({catalogItems.filter((c) => c.currentPagu === 0).length})
          </button>

          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
              filterMode === 'all'
                ? 'bg-amber-700 text-white'
                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-300 dark:border-zinc-700'
            }`}
          >
            Semua ({catalogItems.length})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Cari kode atau sub kegiatan..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
          />
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
        <div className="max-h-52 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800 bg-white dark:bg-zinc-900">
          {filteredCatalog.length === 0 ? (
            <div className="p-6 text-center text-zinc-500">
              Tidak ada sub kegiatan pada filter ini.
            </div>
          ) : (
            filteredCatalog.map((item) => {
              const isSelected = item.kode === selectedKode;
              return (
                <button
                  key={item.kode}
                  type="button"
                  onClick={() => handleSelectItem(item)}
                  className={`w-full p-3 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${
                    isSelected
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-l-4 border-amber-600'
                      : 'hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-amber-800 dark:text-amber-300">
                        {item.kode}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                        {item.kegiatanNama}
                      </span>
                    </div>
                    <div className="font-bold text-zinc-900 dark:text-zinc-100">
                      {item.nama}
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0 font-mono space-y-0.5">
                    <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                      Renstra {selectedYear}:{' '}
                      <strong className="text-zinc-900 dark:text-zinc-100">
                        {formatRupiah(item.renstraPagu)}
                      </strong>{' '}
                      ({item.renstraTarget} {item.satuan})
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Form Pengisian Target, Pagu & Multi-Pengampu */}
        {selectedItem && (
          <form
            id="add-sub-renstra-form"
            onSubmit={handleCommitAdd}
            className="p-4 rounded-xl border border-amber-500/40 bg-amber-50/30 dark:bg-amber-950/15 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 pb-2.5">
              <div className="font-bold text-sm text-zinc-900 dark:text-zinc-100">
                {selectedItem.kode} · {selectedItem.nama}
              </div>

              <button
                type="button"
                onClick={() => {
                  setTargetVal(String(selectedItem.renstraTarget));
                  setPaguVal(selectedItem.renstraPagu);
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-semibold"
              >
                Gunakan Target &amp; Pagu Renstra ({formatRupiah(selectedItem.renstraPagu)})
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Target ({selectedItem.satuan})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Desimal pakai titik, mis. 99.48"
                  value={targetVal}
                  onChange={(e) => setTargetVal(e.target.value.replace(/,/g, '.'))}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Pagu Anggaran (Rp · Angka)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={paguVal}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    setPaguVal(digits === '' ? 0 : Number(digits));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Bidang Pelaksana (Opsional)
                </label>
                <select
                  value={bidangId}
                  onChange={(e) => setBidangId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                >
                  <option value="">-- Belum Ditentukan (Kosong) --</option>
                  {bidangList.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.kode} · {b.nama} ({b.singkatan})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Output Sub Kegiatan
                </label>
                <input
                  type="text"
                  value={outputVal}
                  onChange={(e) => setOutputVal(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-semibold text-zinc-800 dark:text-zinc-200">
                  Sumber Dana (Dokumen RKO)
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  {DEFAULT_RKO_SUMBER_DANA_OPTIONS.map((src) => {
                    const active = parseSumberDanaString(sumberDanaVal).some(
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
                        className={`h-6 px-2 rounded-md text-[10px] font-bold border transition-colors ${
                          active
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                            : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700'
                        }`}
                      >
                        {src}
                      </button>
                    );
                  })}
                </div>
              </div>
              <input
                type="text"
                value={sumberDanaVal}
                onChange={(e) => setSumberDanaVal(e.target.value)}
                placeholder="Pisahkan dengan koma, mis. DAU, PAD"
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono"
              />
            </div>

            {/* Multi-Pengampu Checklist */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="font-semibold text-zinc-800 dark:text-zinc-200">
                  Pegawai Pengampu Indikator ({pengampuNips.length} dipilih, opsional)
                </label>
                {pengampuNips.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPengampuNips([])}
                    className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline font-semibold"
                  >
                    Kosongkan
                  </button>
                )}
              </div>

              <input
                type="text"
                value={pegawaiSearch}
                onChange={(e) => setPegawaiSearch(e.target.value)}
                placeholder="Cari pegawai..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
              />

              <div className="max-h-32 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200/70 dark:divide-zinc-800 bg-white dark:bg-zinc-900">
                {filteredPegawai.map((p) => {
                  const checked = pengampuNips.includes(p.nip);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePengampuNip(p.nip)}
                      className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 transition-colors ${
                        checked
                          ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                          : 'hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {checked ? (
                          <CheckSquare className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        )}
                        <span className="font-semibold truncate">{p.nama}</span>
                      </div>
                      <span className="text-[10px] text-zinc-500 shrink-0">{p.bidangNama}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Footer */}
      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2 text-xs shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-9 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold"
        >
          Batal
        </button>
        <button
          type="submit"
          form="add-sub-renstra-form"
          disabled={!selectedItem}
          className="min-h-9 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white font-bold flex items-center gap-1.5"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Simpan</span>
        </button>
      </div>
    </ModalPortal>
  );
};
