import React, { useState } from 'react';
import { DatabaseState, HierarchyLevel, RenjaItem } from '../types/database';
import { formatRupiah } from '../utils/database';
import {
  Database,
  PlusCircle,
  Download,
  Upload,
  RefreshCw,
  Sliders,
  CheckCircle2,
  FileSpreadsheet,
  AlertTriangle,
} from 'lucide-react';

interface DatabaseManagerProps {
  state: DatabaseState;
  onUpdateState: (newState: DatabaseState) => void;
  onResetDatabase: () => void;
  onExportCSV: () => void;
  onAddNewSubkegiatan: (newItem: RenjaItem) => void;
}

export const DatabaseManager: React.FC<DatabaseManagerProps> = ({
  state,
  onUpdateState,
  onResetDatabase,
  onExportCSV,
  onAddNewSubkegiatan,
}) => {
  const { renjaItems, activeTahun, viewMode } = state;
  const [showAddModal, setShowAddModal] = useState(false);
  const [simulationPercent, setSimulationPercent] = useState<number>(5);
  const [simulationTarget, setSimulationTarget] = useState<'all' | '5.03.01' | '05.03.02' | '05.04.02'>('all');
  const [jsonInput, setJsonInput] = useState('');
  const [notification, setNotification] = useState<string | null>(null);

  // New Subkegiatan form state
  const [newKode, setNewKode] = useState('');
  const [newParentKode, setNewParentKode] = useState('5.03.01.2.01');
  const [newNama, setNewNama] = useState('');
  const [newOutcome, setNewOutcome] = useState('');
  const [newIndikator, setNewIndikator] = useState('');
  const [newSatuan, setNewSatuan] = useState('Laporan');
  const [newPagu, setNewPagu] = useState<number>(50000000);

  const showNotice = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  // Run APBD Perubahan Simulation
  const handleRunSimulation = () => {
    const factor = 1 + simulationPercent / 100;
    const updated = renjaItems.map((item) => {
      if (item.level !== 'subkegiatan') return item;
      const shouldApply = simulationTarget === 'all' || item.kode.startsWith(simulationTarget);
      if (!shouldApply) return item;

      const newPaguPerubahan = Math.round(item.paguPenetapan * factor);
      const deltaPagu = newPaguPerubahan - item.paguPenetapan;
      const deltaPaguPersen = item.paguPenetapan > 0 ? (deltaPagu / item.paguPenetapan) * 100 : 0;
      const statusPenyesuaian = deltaPagu > 0 ? 'bertambah' : deltaPagu < 0 ? 'berkurang' : 'tetap';

      return {
        ...item,
        paguPerubahan: newPaguPerubahan,
        deltaPagu,
        deltaPaguPersen: Number(deltaPaguPersen.toFixed(2)),
        statusPenyesuaian: statusPenyesuaian as 'tetap' | 'bertambah' | 'berkurang',
      };
    });

    onUpdateState({
      ...state,
      viewMode: 'perubahan',
      renjaItems: updated,
      lastUpdated: new Date().toISOString(),
    });

    showNotice(`Simulasi APBD Perubahan ${simulationPercent > 0 ? '+' : ''}${simulationPercent}% berhasil diterapkan!`);
  };

  // Download JSON
  const handleExportJSON = () => {
    const jsonStr = JSON.stringify(state, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_renstra_renja_${activeTahun}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Database JSON berhasil diunduh ke perangkat Anda.');
  };

  // Restore JSON
  const handleImportJSON = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      if (parsed && parsed.renjaItems && Array.isArray(parsed.renjaItems)) {
        onUpdateState(parsed);
        setJsonInput('');
        showNotice('Database berhasil dipulihkan dari data JSON.');
      } else {
        alert('Format file JSON tidak valid atau struktur tidak sesuai.');
      }
    } catch (e) {
      alert('Terjadi kesalahan saat memproses JSON: ' + String(e));
    }
  };

  // Create Subkegiatan Submit
  const handleCreateSubkegiatan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKode || !newNama || !newParentKode) {
      alert('Mohon lengkapi kode, nama subkegiatan, dan kegiatan induk.');
      return;
    }

    // Default profile
    const qRatios = [0.2, 0.3, 0.3, 0.2];
    const tq1 = Math.round(newPagu * qRatios[0]);
    const tq2 = Math.round(newPagu * qRatios[1]);
    const tq3 = Math.round(newPagu * qRatios[2]);
    const tq4 = newPagu - (tq1 + tq2 + tq3);

    const subItem: RenjaItem = {
      id: `custom-sub-${Date.now()}`,
      renstraKode: newKode,
      kode: newKode,
      level: 'subkegiatan',
      parentKode: newParentKode,
      tahun: activeTahun,
      nama: newNama,
      outcomeOutput: newOutcome || 'Terlaksananya subkegiatan pendukung urusan',
      indikator: newIndikator || 'Jumlah Laporan Pelaksanaan',
      satuan: newSatuan,
      targetPenetapan: 1,
      paguPenetapan: newPagu,
      targetPerubahan: 1,
      paguPerubahan: newPagu,
      statusPenyesuaian: 'tetap',
      deltaPagu: 0,
      deltaPaguPersen: 0,
      isPaguAccumulated: false,
      triwulan: {
        tw1: {
          targetFisik: 20,
          targetFisikKumulatif: 20,
          realisasiFisik: 20,
          realisasiFisikKumulatif: 20,
          targetKeuangan: tq1,
          targetKeuanganKumulatif: tq1,
          realisasiKeuangan: Math.round(tq1 * 0.95),
          realisasiKeuanganKumulatif: Math.round(tq1 * 0.95),
          persenPenyerapanKeuangan: 19,
          deviasiFisik: 0,
          deviasiKeuangan: 0,
          statusKinerja: 'Sangat Tinggi',
        },
        tw2: {
          targetFisik: 30,
          targetFisikKumulatif: 50,
          realisasiFisik: 28,
          realisasiFisikKumulatif: 48,
          targetKeuangan: tq2,
          targetKeuanganKumulatif: tq1 + tq2,
          realisasiKeuangan: Math.round(tq2 * 0.9),
          realisasiKeuanganKumulatif: Math.round(tq1 * 0.95 + tq2 * 0.9),
          persenPenyerapanKeuangan: 46,
          deviasiFisik: -2,
          deviasiKeuangan: -4,
          statusKinerja: 'Tinggi',
        },
        tw3: {
          targetFisik: 30,
          targetFisikKumulatif: 80,
          realisasiFisik: 20,
          realisasiFisikKumulatif: 68,
          targetKeuangan: tq3,
          targetKeuanganKumulatif: tq1 + tq2 + tq3,
          realisasiKeuangan: Math.round(tq3 * 0.6),
          realisasiKeuanganKumulatif: Math.round(tq1 * 0.95 + tq2 * 0.9 + tq3 * 0.6),
          persenPenyerapanKeuangan: 64,
          deviasiFisik: -12,
          deviasiKeuangan: -16,
          statusKinerja: 'Sedang',
        },
        tw4: {
          targetFisik: 20,
          targetFisikKumulatif: 100,
          realisasiFisik: 0,
          realisasiFisikKumulatif: 68,
          targetKeuangan: tq4,
          targetKeuanganKumulatif: newPagu,
          realisasiKeuangan: 0,
          realisasiKeuanganKumulatif: Math.round(tq1 * 0.95 + tq2 * 0.9 + tq3 * 0.6),
          persenPenyerapanKeuangan: 64,
          deviasiFisik: -32,
          deviasiKeuangan: -36,
          statusKinerja: 'Sedang',
        },
      },
      updatedAt: new Date().toISOString(),
    };

    onAddNewSubkegiatan(subItem);
    setShowAddModal(false);
    setNewKode('');
    setNewNama('');
    showNotice(`Subkegiatan ${subItem.kode} berhasil ditambahkan ke database!`);
  };

  const kegiatans = renjaItems.filter((i) => i.level === 'kegiatan');

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className="bg-emerald-800 text-white p-3 rounded-lg text-xs font-semibold shadow-md flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              Manajemen Data Terstruktur & Rekalkulasi Otomatis
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              Pusat Pengelolaan Database Renja & Renstra
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Fitur simulasi penyesuaian pagu, input kegiatan baru, ekspor/impor berkas, serta rekalkulasi agregasi berjenjang.
            </p>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg shadow-xs transition-colors shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Tambah Subkegiatan Baru</span>
          </button>
        </div>
      </div>

      {/* Grid of Automation Tools */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Tool 1: Simulasi APBD Perubahan */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Simulasi Penyesuaian Pagu (APBD Perubahan / PAK)
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mensimulasikan kenaikan atau penurunan pagu anggaran belanja secara otomatis dengan rekalkulasi agregasi ke level kegiatan, program, dan urusan.
          </p>

          <div className="space-y-3 pt-2">
            <div>
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                Target Ruang Lingkup Program:
              </label>
              <select
                value={simulationTarget}
                onChange={(e) => setSimulationTarget(e.target.value as any)}
                className="w-full text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
              >
                <option value="all">Semua Program SKPD</option>
                <option value="5.03.01">Program Penunjang Pemerintahan Daerah (5.03.01)</option>
                <option value="05.03.02">Program Kepegawaian Daerah (05.03.02)</option>
                <option value="05.04.02">Program Pengembangan SDM / Diklat (05.04.02)</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Persentase Pergeseran:
                </span>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {simulationPercent > 0 ? '+' : ''}{simulationPercent}%
                </span>
              </div>
              <input
                type="range"
                min="-20"
                max="25"
                step="1"
                value={simulationPercent}
                onChange={(e) => setSimulationPercent(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-1">
                <span>-20% (Efisiensi)</span>
                <span>0% (Tetap)</span>
                <span>+25% (Penambahan)</span>
              </div>
            </div>

            <button
              onClick={handleRunSimulation}
              className="w-full py-2 px-3 text-xs font-semibold text-white bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 rounded-lg transition-colors shadow-xs"
            >
              Jalankan Simulasi dan Rekalkulasi Database
            </button>
          </div>
        </div>

        {/* Tool 2: Backup, Export & Restore */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Cadangan & Pemulihan Berkas Database
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ekspor seluruh snapshot database perencanaan dalam format JSON atau rekapitulasi tabular CSV untuk keperluan arsip dan pelaporan.
          </p>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              onClick={handleExportJSON}
              className="flex-1 py-2 px-3 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Cadangkan JSON</span>
            </button>

            <button
              onClick={onExportCSV}
              className="flex-1 py-2 px-3 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Unduh CSV Renja</span>
            </button>

            <button
              onClick={onResetDatabase}
              className="py-2 px-3 text-xs font-medium text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/40 rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset Standar</span>
            </button>
          </div>

          <div className="pt-2">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
              Pulihkan dari Kode JSON Cadangan:
            </label>
            <textarea
              rows={2}
              placeholder="Tempelkan teks JSON cadangan di sini..."
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              className="w-full text-xs font-mono p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
            />
            <button
              disabled={!jsonInput.trim()}
              onClick={handleImportJSON}
              className="mt-1.5 w-full py-1.5 px-3 text-xs font-medium text-slate-800 dark:text-slate-200 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
            >
              Impor & Perbarui Database
            </button>
          </div>
        </div>
      </div>

      {/* Modal: Tambah Subkegiatan Baru */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
              Tambah Subkegiatan Baru ke Renja {activeTahun}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Nomenklatur baru akan diintegrasikan secara otomatis ke pohon hierarki dan pemantauan triwulan.
            </p>

            <form onSubmit={handleCreateSubkegiatan} className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  Kegiatan Induk:
                </label>
                <select
                  value={newParentKode}
                  onChange={(e) => setNewParentKode(e.target.value)}
                  className="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                >
                  {kegiatans.map((k) => (
                    <option key={k.kode} value={k.kode}>
                      {k.kode} - {k.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Kode Subkegiatan:
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 5.03.01.2.01.0099"
                    value={newKode}
                    onChange={(e) => setNewKode(e.target.value)}
                    className="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Satuan Ukur:
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Dokumen / Laporan / Orang"
                    value={newSatuan}
                    onChange={(e) => setNewSatuan(e.target.value)}
                    className="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  Nama Subkegiatan:
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fasilitasi Digitalisasi Tata Kelola Kepegawaian"
                  value={newNama}
                  onChange={(e) => setNewNama(e.target.value)}
                  className="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  Indikator Kinerja Output:
                </label>
                <input
                  type="text"
                  placeholder="e.g. Jumlah Modul Sistem Kepegawaian yang Terintegrasi"
                  value={newIndikator}
                  onChange={(e) => setNewIndikator(e.target.value)}
                  className="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  Pagu Anggaran (Rp):
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000000"
                  value={newPagu}
                  onChange={(e) => setNewPagu(Number(e.target.value))}
                  className="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-mono"
                />
                <span className="text-[11px] text-slate-500 font-mono mt-0.5 block">
                  {formatRupiah(newPagu)}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg font-semibold text-white bg-emerald-700 hover:bg-emerald-600 transition-colors shadow-xs"
                >
                  Simpan & Otomasi Hitung
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
