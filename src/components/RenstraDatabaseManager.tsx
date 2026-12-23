import React, { useState, useEffect } from 'react';
import { RenstraDatabaseState, RenstraSubkegiatan } from '../types/renstra';
import {
  buildInitialRenstraDatabase,
  formatRupiah,
  recalculateCascadingPagu,
} from '../utils/cascadingRenstraData';
import {
  RefreshCw,
  Download,
  Upload,
  Plus,
  CheckCircle2,
  FileSpreadsheet,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useLockBodyScroll } from '../utils/useLockBodyScroll';

interface RenstraDatabaseManagerProps {
  state: RenstraDatabaseState;
  selectedYear?: number;
  onUpdateState: (newState: RenstraDatabaseState) => void;
  onExportCSV: () => void;
}

export const RenstraDatabaseManager: React.FC<RenstraDatabaseManagerProps> = ({
  state,
  onUpdateState,
  onExportCSV,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  useLockBodyScroll(showAddModal);
  const [newParentKegiatanKode, setNewParentKegiatanKode] = useState('');
  const [newKode, setNewKode] = useState('');
  const [newNama, setNewNama] = useState('');
  const [newIndikator, setNewIndikator] = useState('Jumlah Laporan Pelaksanaan');
  const [newSatuan, setNewSatuan] = useState('Laporan');
  const [newTarget, setNewTarget] = useState('1');
  const [newPagu, setNewPagu] = useState<number>(10000000);
  const [notification, setNotification] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    if (!showAddModal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowAddModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAddModal]);

  const allKegiatans: { kode: string; nama: string; programNama: string }[] = [];
  state.programs.forEach((p) => {
    p.indikatorList.forEach((ind) => {
      ind.kegiatans.forEach((k) => {
        allKegiatans.push({
          kode: k.kode,
          nama: k.nama,
          programNama: p.nama,
        });
      });
    });
  });

  const showToast = (msg: string) => {
    setErrorMessage(null);
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  const handleConfirmReset = () => {
    const initial = buildInitialRenstraDatabase();
    onUpdateState(initial);
    setConfirmingReset(false);
    showToast('Database Renstra berhasil diatur ulang ke acuan resmi awal.');
  };

  const handleExportJSON = () => {
    const dataStr =
      'data:text/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify(state, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `Renstra_Cascading_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('File cadangan JSON Renstra berhasil diunduh.');
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed && parsed.programs && Array.isArray(parsed.programs)) {
          const cascaded = recalculateCascadingPagu(parsed.programs);
          onUpdateState({
            ...parsed,
            programs: cascaded,
            lastUpdated: new Date().toISOString(),
          });
          showToast('Database Renstra berhasil dipulihkan dari file JSON.');
        } else {
          setErrorMessage(
            'Format file JSON tidak valid. Pastikan file memiliki array "programs" Renstra.'
          );
        }
      } catch (err) {
        setErrorMessage(`Gagal membaca file JSON (${file.name}): ${String(err)}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddSubkegiatan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newParentKegiatanKode || !newKode.trim() || !newNama.trim()) {
      setErrorMessage(
        'Mohon pilih kegiatan induk serta lengkapi kode rekening dan uraian subkegiatan.'
      );
      return;
    }

    const newSub: RenstraSubkegiatan = {
      id: `sub-custom-${Date.now()}`,
      kode: newKode.trim(),
      nama: newNama.trim(),
      outcomeOutput: 'Terlaksananya subkegiatan pendukung operasional',
      indikator: newIndikator,
      satuan: newSatuan,
      parentKegiatanKode: newParentKegiatanKode,
      baseline2024: { target: newTarget },
      targets: {
        2025: newTarget,
        2026: newTarget,
        2027: newTarget,
        2028: newTarget,
        2029: newTarget,
        2030: newTarget,
      },
      pagu: {
        2025: newPagu,
        2026: newPagu,
        2027: newPagu,
        2028: newPagu,
        2029: newPagu,
        2030: newPagu,
      },
    };

    const updatedPrograms = state.programs.map((p) => {
      return {
        ...p,
        indikatorList: p.indikatorList.map((ind) => {
          return {
            ...ind,
            kegiatans: ind.kegiatans.map((k) => {
              if (k.kode === newParentKegiatanKode) {
                return {
                  ...k,
                  subkegiatans: [...k.subkegiatans, newSub],
                };
              }
              return k;
            }),
          };
        }),
      };
    });

    const cascaded = recalculateCascadingPagu(updatedPrograms);
    onUpdateState({
      ...state,
      programs: cascaded,
      lastUpdated: new Date().toISOString(),
    });

    setShowAddModal(false);
    setNewKode('');
    setNewNama('');
    showToast(`Subkegiatan ${newSub.kode} berhasil ditambahkan ke Renstra.`);
  };

  const totalProgram = state.programs.length;
  const totalIndikator = state.programs.reduce((sum, p) => sum + p.indikatorList.length, 0);
  const totalKegiatan = state.programs.reduce(
    (sum, p) => sum + p.indikatorList.reduce((iSum, i) => iSum + i.kegiatans.length, 0),
    0
  );
  const totalSubkegiatan = state.programs.reduce(
    (sum, p) =>
      sum +
      p.indikatorList.reduce(
        (iSum, i) => iSum + i.kegiatans.reduce((kSum, k) => kSum + k.subkegiatans.length, 0),
        0
      ),
    0
  );

  return (
    <div className="space-y-4">
      {/* Toast Notifications */}
      {notification && (
        <div
          role="status"
          className="p-3 bg-zinc-950 text-white text-xs rounded-xl flex items-center justify-between gap-2 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="font-bold">{notification}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            aria-label="Tutup notifikasi"
            className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-zinc-300 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200 text-xs rounded-xl flex items-start justify-between gap-3 shadow-xs"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-800 dark:text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-bold">Kendala Pemrosesan Data</div>
              <p className="mt-0.5 text-amber-900 dark:text-amber-200 font-medium">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Tutup pesan kendala"
            className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 shrink-0 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Top Ledger Strip & Add Button */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <dt className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
              Program
            </dt>
            <dd className="text-base font-extrabold text-zinc-900 dark:text-zinc-100 font-mono mt-0.5">
              {totalProgram}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
              Indikator Outcome
            </dt>
            <dd className="text-base font-extrabold text-zinc-900 dark:text-zinc-100 font-mono mt-0.5">
              {totalIndikator}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
              Kegiatan
            </dt>
            <dd className="text-base font-extrabold text-zinc-900 dark:text-zinc-100 font-mono mt-0.5">
              {totalKegiatan}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
              Subkegiatan
            </dt>
            <dd className="text-base font-extrabold text-amber-600 dark:text-amber-400 font-mono mt-0.5">
              {totalSubkegiatan}
            </dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={() => {
            setErrorMessage(null);
            setShowAddModal(true);
          }}
          className="min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs transition-all duration-150 active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tambah Subkegiatan</span>
        </button>
      </section>

      {/* Primary Operations (CSV & JSON) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs flex flex-col justify-between gap-3 transition-all duration-150 hover:border-zinc-300">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800/80 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                Ekspor Lembar Kerja (CSV)
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 font-medium">
                Unduh seluruh data berjenjang Program hingga Subkegiatan ke format tabel CSV.
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex justify-end">
            <button
              type="button"
              onClick={onExportCSV}
              className="min-h-11 px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-all duration-150 active:scale-95 inline-flex items-center gap-2 shadow-xs"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Unduh CSV</span>
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs flex flex-col justify-between gap-3 transition-all duration-150 hover:border-zinc-300">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
              <Upload className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
                Cadangkan &amp; Pulihkan (JSON)
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 font-medium">
                Simpan cadangan basis data lokal ke file JSON atau pulihkan dari cadangan.
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleExportJSON}
              className="min-h-11 px-3.5 py-2 text-xs font-bold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg transition-all duration-150 active:scale-95 inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Backup JSON</span>
            </button>

            <label
              htmlFor="restore-json-input"
              className="min-h-11 px-3.5 py-2 text-xs font-bold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg transition-all duration-150 active:scale-95 inline-flex items-center gap-1.5 cursor-pointer text-center"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Restore JSON</span>
              <input
                id="restore-json-input"
                type="file"
                accept=".json"
                onChange={handleImportJSON}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Recovery Zone (Reset Default) */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
        <div>
          <h4 className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
            Kembalikan ke Acuan Resmi
          </h4>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 font-medium">
            Reset basis data lokal ke dokumen lampiran Renstra awal BKPSDM.
          </p>
        </div>

        <div className="shrink-0">
          {confirmingReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="min-h-11 px-3 py-2 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="min-h-11 px-3.5 py-2 text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 rounded-lg transition-all duration-150 active:scale-95 inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Konfirmasi Reset</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="min-h-11 px-3.5 py-2 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-all duration-150 active:scale-95 inline-flex items-center gap-1.5 border border-zinc-200 dark:border-zinc-700"
            >
              <RefreshCw className="w-4 h-4 text-zinc-500" aria-hidden="true" />
              <span>Reset ke Acuan Resmi</span>
            </button>
          )}
        </div>
      </section>

      {/* Modal Tambah Subkegiatan */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-subkegiatan-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-lg w-full p-6 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h3 id="add-subkegiatan-title" className="text-base font-extrabold text-zinc-900 dark:text-zinc-100">
                  Tambah Subkegiatan Baru
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 font-medium">
                  Pagu belanja akan dialokasikan pada subkegiatan ini dan terakumulasi otomatis ke Kegiatan dan Program induk.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Tutup dialog"
                className="min-w-9 min-h-9 inline-flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0 transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleAddSubkegiatan} className="space-y-3.5 text-xs mt-4">
              <div>
                <label
                  htmlFor="add-parent-kegiatan"
                  className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1"
                >
                  Kegiatan Induk:
                </label>
                <select
                  id="add-parent-kegiatan"
                  value={newParentKegiatanKode}
                  onChange={(e) => {
                    setNewParentKegiatanKode(e.target.value);
                    if (e.target.value && !newKode) {
                      setNewKode(`${e.target.value}.0099`);
                    }
                  }}
                  className="min-h-11 w-full p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-bold"
                  required
                >
                  <option value="">Pilih Kegiatan Induk</option>
                  {allKegiatans.map((k) => (
                    <option key={k.kode} value={k.kode}>
                      {k.kode} - {k.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="add-sub-kode"
                  className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1"
                >
                  Kode Rekening:
                </label>
                <input
                  id="add-sub-kode"
                  type="text"
                  placeholder="Contoh: 5.03.01.2.06.0099"
                  value={newKode}
                  onChange={(e) => setNewKode(e.target.value)}
                  className="min-h-11 w-full p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono font-bold"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="add-sub-nama"
                  className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1"
                >
                  Uraian Nomenklatur Subkegiatan:
                </label>
                <input
                  id="add-sub-nama"
                  type="text"
                  placeholder="Contoh: Pengadaan Sarana Pendukung..."
                  value={newNama}
                  onChange={(e) => setNewNama(e.target.value)}
                  className="min-h-11 w-full p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="add-sub-indikator"
                    className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1"
                  >
                    Indikator:
                  </label>
                  <input
                    id="add-sub-indikator"
                    type="text"
                    value={newIndikator}
                    onChange={(e) => setNewIndikator(e.target.value)}
                    className="min-h-11 w-full p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium"
                  />
                </div>
                <div>
                  <label
                    htmlFor="add-sub-satuan"
                    className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1"
                  >
                    Satuan:
                  </label>
                  <input
                    id="add-sub-satuan"
                    type="text"
                    value={newSatuan}
                    onChange={(e) => setNewSatuan(e.target.value)}
                    className="min-h-11 w-full p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="add-sub-target"
                    className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1"
                  >
                    Target Tahunan:
                  </label>
                  <input
                    id="add-sub-target"
                    type="text"
                    value={newTarget}
                    onChange={(e) => setNewTarget(e.target.value)}
                    className="min-h-11 w-full p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono font-bold"
                  />
                </div>
                <div>
                  <label
                    htmlFor="add-sub-pagu"
                    className="font-bold text-zinc-800 dark:text-zinc-200 block mb-1"
                  >
                    Pagu Tahunan (Rp):
                  </label>
                  <input
                    id="add-sub-pagu"
                    type="number"
                    step="1000"
                    value={newPagu}
                    onChange={(e) => setNewPagu(Number(e.target.value))}
                    className="min-h-11 w-full p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-mono font-bold"
                  />
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-400 font-mono mt-1 block">
                    {formatRupiah(newPagu)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="min-h-11 px-4 py-2 rounded-lg font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-11 px-4 py-2 rounded-lg font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-xs transition-all duration-150 active:scale-95"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
