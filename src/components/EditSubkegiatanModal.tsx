import React, { useState } from 'react';
import { RenjaItem } from '../types/database';
import { formatRupiah, getStatusKinerja } from '../utils/database';
import { X, Save, TrendingUp, DollarSign, Activity } from 'lucide-react';

interface EditSubkegiatanModalProps {
  item: RenjaItem;
  onClose: () => void;
  onSave: (updatedItem: RenjaItem) => void;
  initialTab?: 'budget' | 'realization';
}

export const EditSubkegiatanModal: React.FC<EditSubkegiatanModalProps> = ({
  item,
  onClose,
  onSave,
  initialTab = 'budget',
}) => {
  const [activeTab, setActiveTab] = useState<'budget' | 'realization'>(initialTab);

  // Form states
  const [nama, setNama] = useState(item.nama);
  const [targetPenetapan, setTargetPenetapan] = useState(item.targetPenetapan);
  const [paguPenetapan, setPaguPenetapan] = useState(item.paguPenetapan);
  const [targetPerubahan, setTargetPerubahan] = useState(item.targetPerubahan);
  const [paguPerubahan, setPaguPerubahan] = useState(item.paguPerubahan);

  // Realizations for TW1, TW2, TW3, TW4
  const [tw1RF, setTw1RF] = useState(item.triwulan.tw1.realisasiFisik);
  const [tw1RQ, setTw1RQ] = useState(item.triwulan.tw1.realisasiKeuangan);

  const [tw2RF, setTw2RF] = useState(item.triwulan.tw2.realisasiFisik);
  const [tw2RQ, setTw2RQ] = useState(item.triwulan.tw2.realisasiKeuangan);

  const [tw3RF, setTw3RF] = useState(item.triwulan.tw3.realisasiFisik);
  const [tw3RQ, setTw3RQ] = useState(item.triwulan.tw3.realisasiKeuangan);

  const [tw4RF, setTw4RF] = useState(item.triwulan.tw4.realisasiFisik);
  const [tw4RQ, setTw4RQ] = useState(item.triwulan.tw4.realisasiKeuangan);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    const deltaPagu = paguPerubahan - paguPenetapan;
    const deltaPaguPersen = paguPenetapan > 0 ? (deltaPagu / paguPenetapan) * 100 : 0;
    const statusPenyesuaian = deltaPagu > 0 ? 'bertambah' : deltaPagu < 0 ? 'berkurang' : 'tetap';

    // Compute cumulative values for each quarter
    const rf1Kum = Number(tw1RF);
    const rq1Kum = Number(tw1RQ);

    const rf2Kum = Number(tw1RF) + Number(tw2RF);
    const rq2Kum = Number(tw1RQ) + Number(tw2RQ);

    const rf3Kum = Number(tw1RF) + Number(tw2RF) + Number(tw3RF);
    const rq3Kum = Number(tw1RQ) + Number(tw2RQ) + Number(tw3RQ);

    const rf4Kum = Number(tw1RF) + Number(tw2RF) + Number(tw3RF) + Number(tw4RF);
    const rq4Kum = Number(tw1RQ) + Number(tw2RQ) + Number(tw3RQ) + Number(tw4RQ);

    const activePagu = paguPerubahan || 1;

    const buildUpdatedTW = (
      tf: number,
      tfKum: number,
      rf: number,
      rfKum: number,
      tq: number,
      tqKum: number,
      rq: number,
      rqKum: number
    ) => {
      const persenPenyerapan = Number(((rqKum / activePagu) * 100).toFixed(2));
      const targetKeuanganPersen = (tqKum / activePagu) * 100;
      const devKeuangan = Number((persenPenyerapan - targetKeuanganPersen).toFixed(2));
      const devFisik = Number((rfKum - tfKum).toFixed(2));

      const capaianFisikRasio = tfKum > 0 ? (rfKum / tfKum) * 100 : 100;
      const capaianKeuanganRasio = tqKum > 0 ? (rqKum / tqKum) * 100 : 100;
      const skor = (capaianFisikRasio + capaianKeuanganRasio) / 2;

      return {
        targetFisik: tf,
        targetFisikKumulatif: tfKum,
        realisasiFisik: rf,
        realisasiFisikKumulatif: rfKum,
        targetKeuangan: tq,
        targetKeuanganKumulatif: tqKum,
        realisasiKeuangan: rq,
        realisasiKeuanganKumulatif: rqKum,
        persenPenyerapanKeuangan: persenPenyerapan,
        deviasiFisik: devFisik,
        deviasiKeuangan: devKeuangan,
        statusKinerja: getStatusKinerja(skor),
      };
    };

    const updatedItem: RenjaItem = {
      ...item,
      nama,
      targetPenetapan,
      paguPenetapan: Number(paguPenetapan),
      targetPerubahan,
      paguPerubahan: Number(paguPerubahan),
      deltaPagu,
      deltaPaguPersen: Number(deltaPaguPersen.toFixed(2)),
      statusPenyesuaian: statusPenyesuaian as 'tetap' | 'bertambah' | 'berkurang',
      triwulan: {
        tw1: buildUpdatedTW(
          item.triwulan.tw1.targetFisik,
          item.triwulan.tw1.targetFisikKumulatif,
          Number(tw1RF),
          rf1Kum,
          item.triwulan.tw1.targetKeuangan,
          item.triwulan.tw1.targetKeuanganKumulatif,
          Number(tw1RQ),
          rq1Kum
        ),
        tw2: buildUpdatedTW(
          item.triwulan.tw2.targetFisik,
          item.triwulan.tw2.targetFisikKumulatif,
          Number(tw2RF),
          rf2Kum,
          item.triwulan.tw2.targetKeuangan,
          item.triwulan.tw2.targetKeuanganKumulatif,
          Number(tw2RQ),
          rq2Kum
        ),
        tw3: buildUpdatedTW(
          item.triwulan.tw3.targetFisik,
          item.triwulan.tw3.targetFisikKumulatif,
          Number(tw3RF),
          rf3Kum,
          item.triwulan.tw3.targetKeuangan,
          item.triwulan.tw3.targetKeuanganKumulatif,
          Number(tw3RQ),
          rq3Kum
        ),
        tw4: buildUpdatedTW(
          item.triwulan.tw4.targetFisik,
          item.triwulan.tw4.targetFisikKumulatif,
          Number(tw4RF),
          rf4Kum,
          item.triwulan.tw4.targetKeuangan,
          item.triwulan.tw4.targetKeuanganKumulatif,
          Number(tw4RQ),
          rq4Kum
        ),
      },
      updatedAt: new Date().toISOString(),
    };

    onSave(updatedItem);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-2xl w-full p-6 shadow-2xl overflow-y-auto max-h-[90vh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
              <span>{item.kode}</span>
              <span aria-hidden="true">·</span>
              <span className="uppercase">{item.level}</span>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1">
              {item.nama}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Indikator: {item.indikator} ({item.satuan})
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab navigation */}
        <div className="flex items-center gap-2 my-4 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('budget')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
              activeTab === 'budget'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Target & Pagu (Penetapan vs Perubahan)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('realization')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
              activeTab === 'realization'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Input Realisasi Real-Time Triwulanan
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {activeTab === 'budget' && (
            <div className="space-y-4">
              {item.level !== 'subkegiatan' && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
                  <div className="font-semibold shrink-0">Prinsip Akumulasi:</div>
                  <div>
                    Pagu pada tingkat <strong>{item.level.toUpperCase()}</strong> tidak diinput manual, melainkan terhitung otomatis dari akumulasi seluruh subkegiatan di bawahnya. Untuk mengubah pagu ini, silakan sesuaikan pagu pada masing-masing subkegiatan terkait.
                  </div>
                </div>
              )}

              <div>
                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  Uraian Nomenklatur {item.level.toUpperCase()}:
                </label>
                <input
                  type="text"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="space-y-3">
                  <div className="font-semibold text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 pb-1 flex items-center justify-between">
                    <span>APBD Penetapan (Murni)</span>
                    {item.level !== 'subkegiatan' && (
                      <span className="text-[10px] text-slate-500 font-normal">[Akumulasi]</span>
                    )}
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1">
                      Target Fisik Penetapan ({item.satuan}):
                    </label>
                    <input
                      type="text"
                      value={targetPenetapan}
                      onChange={(e) => setTargetPenetapan(e.target.value)}
                      className="w-full p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1">
                      Pagu Belanja Penetapan (Rp):
                    </label>
                    <input
                      type="number"
                      step="1000"
                      disabled={item.level !== 'subkegiatan'}
                      value={paguPenetapan}
                      onChange={(e) => setPaguPenetapan(Number(e.target.value))}
                      className={`w-full p-2 rounded-md border font-mono ${
                        item.level !== 'subkegiatan'
                          ? 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 cursor-not-allowed border-slate-200 dark:border-slate-700'
                          : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'
                      }`}
                    />
                    <span className="text-[11px] text-slate-500 font-mono mt-0.5 block">
                      {formatRupiah(paguPenetapan)}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="font-semibold text-amber-700 dark:text-amber-400 border-b border-slate-200 dark:border-slate-700 pb-1 flex items-center justify-between">
                    <span>APBD Perubahan (PAK)</span>
                    {item.level !== 'subkegiatan' && (
                      <span className="text-[10px] text-slate-500 font-normal">[Akumulasi]</span>
                    )}
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1">
                      Target Fisik Perubahan ({item.satuan}):
                    </label>
                    <input
                      type="text"
                      value={targetPerubahan}
                      onChange={(e) => setTargetPerubahan(e.target.value)}
                      className="w-full p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1">
                      Pagu Belanja Perubahan (Rp):
                    </label>
                    <input
                      type="number"
                      step="1000"
                      disabled={item.level !== 'subkegiatan'}
                      value={paguPerubahan}
                      onChange={(e) => setPaguPerubahan(Number(e.target.value))}
                      className={`w-full p-2 rounded-md border font-mono ${
                        item.level !== 'subkegiatan'
                          ? 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 cursor-not-allowed border-slate-200 dark:border-slate-700'
                          : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'
                      }`}
                    />
                    <span className="text-[11px] text-slate-500 font-mono mt-0.5 block">
                      {formatRupiah(paguPerubahan)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Delta info */}
              <div className="text-xs font-mono text-slate-600 dark:text-slate-400 p-2.5 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-between">
                <span>Pergeseran Pagu:</span>
                <span className={paguPerubahan >= paguPenetapan ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                  {paguPerubahan - paguPenetapan >= 0 ? '+' : ''}{formatRupiah(paguPerubahan - paguPenetapan)} ({(((paguPerubahan - paguPenetapan) / (paguPenetapan || 1)) * 100).toFixed(2)}%)
                </span>
              </div>
            </div>
          )}

          {activeTab === 'realization' && (
            <div className="space-y-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Masukkan realisasi fisik periodik (%) dan penyerapan anggaran belanja (Rp) per triwulan:
              </div>

              {/* TW 1 */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="col-span-2 font-semibold text-slate-800 dark:text-slate-200 flex justify-between">
                  <span>Triwulan I</span>
                  <span className="text-slate-400 font-mono font-normal">
                    Target Fisik: {item.triwulan.tw1.targetFisik}% | Target Keu: {formatRupiah(item.triwulan.tw1.targetKeuangan)}
                  </span>
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1">
                    Realisasi Fisik TW I (%):
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={tw1RF}
                    onChange={(e) => setTw1RF(Number(e.target.value))}
                    className="w-full p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1">
                    Realisasi Belanja TW I (Rp):
                  </label>
                  <input
                    type="number"
                    step="1000"
                    min="0"
                    value={tw1RQ}
                    onChange={(e) => setTw1RQ(Number(e.target.value))}
                    className="w-full p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  />
                </div>
              </div>

              {/* TW 2 */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="col-span-2 font-semibold text-slate-800 dark:text-slate-200 flex justify-between">
                  <span>Triwulan II</span>
                  <span className="text-slate-400 font-mono font-normal">
                    Target Fisik: {item.triwulan.tw2.targetFisik}% | Target Keu: {formatRupiah(item.triwulan.tw2.targetKeuangan)}
                  </span>
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1">
                    Realisasi Fisik TW II (%):
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={tw2RF}
                    onChange={(e) => setTw2RF(Number(e.target.value))}
                    className="w-full p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1">
                    Realisasi Belanja TW II (Rp):
                  </label>
                  <input
                    type="number"
                    step="1000"
                    min="0"
                    value={tw2RQ}
                    onChange={(e) => setTw2RQ(Number(e.target.value))}
                    className="w-full p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  />
                </div>
              </div>

              {/* TW 3 */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="col-span-2 font-semibold text-slate-800 dark:text-slate-200 flex justify-between">
                  <span>Triwulan III</span>
                  <span className="text-slate-400 font-mono font-normal">
                    Target Fisik: {item.triwulan.tw3.targetFisik}% | Target Keu: {formatRupiah(item.triwulan.tw3.targetKeuangan)}
                  </span>
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1">
                    Realisasi Fisik TW III (%):
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={tw3RF}
                    onChange={(e) => setTw3RF(Number(e.target.value))}
                    className="w-full p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1">
                    Realisasi Belanja TW III (Rp):
                  </label>
                  <input
                    type="number"
                    step="1000"
                    min="0"
                    value={tw3RQ}
                    onChange={(e) => setTw3RQ(Number(e.target.value))}
                    className="w-full p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  />
                </div>
              </div>

              {/* TW 4 */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="col-span-2 font-semibold text-slate-800 dark:text-slate-200 flex justify-between">
                  <span>Triwulan IV</span>
                  <span className="text-slate-400 font-mono font-normal">
                    Target Fisik: {item.triwulan.tw4.targetFisik}% | Target Keu: {formatRupiah(item.triwulan.tw4.targetKeuangan)}
                  </span>
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1">
                    Realisasi Fisik TW IV (%):
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={tw4RF}
                    onChange={(e) => setTw4RF(Number(e.target.value))}
                    className="w-full p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 mb-1">
                    Realisasi Belanja TW IV (Rp):
                  </label>
                  <input
                    type="number"
                    step="1000"
                    min="0"
                    value={tw4RQ}
                    onChange={(e) => setTw4RQ(Number(e.target.value))}
                    className="w-full p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-lg font-semibold text-white bg-emerald-700 hover:bg-emerald-600 transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan & Rekalkulasi Otomatis</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
