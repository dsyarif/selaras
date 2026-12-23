/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Database,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  UploadCloud,
  DownloadCloud,
  Copy,
  FileCode2,
  Eye,
  EyeOff,
  X,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import { ModalPortal } from './ModalPortal';
import {
  loadRuntimeSupabaseConfig,
  resolveSupabaseConfig,
  saveRuntimeSupabaseConfig,
  SUPABASE_SCHEMA_SQL,
  SupabaseDiagnosticsResult,
  SupabaseSyncStatus,
  testSupabaseConnection,
} from '../utils/supabaseDb';

interface SupabaseSettingsModalProps {
  syncStatus: SupabaseSyncStatus;
  onClose: () => void;
  onPushFullData: () => Promise<boolean>;
  onPullFromCloud: () => Promise<boolean>;
}

export const SupabaseSettingsModal: React.FC<SupabaseSettingsModalProps> = ({
  syncStatus,
  onClose,
  onPushFullData,
  onPullFromCloud,
}) => {
  const initialResolved = resolveSupabaseConfig();
  const initialRuntime = loadRuntimeSupabaseConfig();

  const [url, setUrl] = useState<string>(initialResolved.url);
  const [anonKey, setAnonKey] = useState<string>(initialResolved.anonKey);
  const [enabled, setEnabled] = useState<boolean>(
    initialRuntime ? initialRuntime.enabled : true
  );
  const [showKey, setShowKey] = useState<boolean>(false);

  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [isPushing, setIsPushing] = useState<boolean>(false);
  const [isPulling, setIsPulling] = useState<boolean>(false);
  const [diagnostics, setDiagnostics] =
    useState<SupabaseDiagnosticsResult | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);
  const [showSqlPanel, setShowSqlPanel] = useState<boolean>(false);
  const [sqlCopied, setSqlCopied] = useState<boolean>(false);

  const runDiagnostics = async (targetUrl: string, targetKey: string) => {
    if (!targetUrl.trim() || !targetKey.trim()) {
      setDiagnostics(null);
      return;
    }
    setIsTesting(true);
    try {
      const res = await testSupabaseConnection({
        url: targetUrl,
        anonKey: targetKey,
        enabled: true,
      });
      setDiagnostics(res);
      if (res.ok && !res.schemaReady) {
        setShowSqlPanel(true);
      }
    } finally {
      setIsTesting(false);
    }
  };

  useEffect(() => {
    if (initialResolved.url && initialResolved.anonKey) {
      void runDiagnostics(initialResolved.url, initialResolved.anonKey);
    }
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = url.trim().replace(/\/+$/, '');
    const cleanKey = anonKey.trim();

    if (enabled && (!cleanUrl || !cleanKey)) {
      setFeedback({
        tone: 'err',
        text: 'Masukkan Project URL dan Anon / Publishable Key Supabase terlebih dahulu.',
      });
      return;
    }

    saveRuntimeSupabaseConfig({
      url: cleanUrl,
      anonKey: cleanKey,
      enabled,
    });

    if (enabled && cleanUrl && cleanKey) {
      await runDiagnostics(cleanUrl, cleanKey);
      setFeedback({
        tone: 'ok',
        text: 'Konfigurasi Supabase disimpan. Jika database cloud masih kosong, klik "Unggah Seluruh Data ke Supabase".',
      });
    } else {
      setDiagnostics(null);
      setFeedback({
        tone: 'warn',
        text: 'Sinkronisasi Supabase dinonaktifkan. Aplikasi menggunakan penyimpanan lokal.',
      });
    }
  };

  const handleResetRuntimeConfig = () => {
    saveRuntimeSupabaseConfig(null);
    const next = resolveSupabaseConfig();
    setUrl(next.url);
    setAnonKey(next.anonKey);
    setEnabled(next.enabled);
    setDiagnostics(null);
    setFeedback({
      tone: 'warn',
      text:
        next.source === 'env'
          ? 'Dikembalikan ke konfigurasi variabel lingkungan (.env).'
          : 'Konfigurasi Supabase dihapus dari peramban. Aplikasi kembali ke mode lokal.',
    });
    if (next.url && next.anonKey) {
      void runDiagnostics(next.url, next.anonKey);
    }
  };

  const handlePushAll = async () => {
    const cleanUrl = url.trim().replace(/\/+$/, '');
    const cleanKey = anonKey.trim();
    if (!cleanUrl || !cleanKey) {
      setFeedback({
        tone: 'err',
        text: 'Simpan Project URL dan Anon Key Supabase sebelum mengunggah data.',
      });
      return;
    }

    saveRuntimeSupabaseConfig({
      url: cleanUrl,
      anonKey: cleanKey,
      enabled: true,
    });
    setEnabled(true);

    setIsPushing(true);
    setFeedback(null);
    try {
      const ok = await onPushFullData();
      await runDiagnostics(cleanUrl, cleanKey);
      if (ok) {
        setFeedback({
          tone: 'ok',
          text: 'Seluruh 9 modul data (Master, Renstra, Renja, Renaksi, Angkas, Realisasi, Uraian Tugas, LKj, Periode) berhasil diunggah ke Supabase.',
        });
      } else {
        setFeedback({
          tone: 'err',
          text: 'Gagal mengunggah data ke Supabase. Pastikan skrip SQL Schema sudah dijalankan di Supabase SQL Editor.',
        });
      }
    } finally {
      setIsPushing(false);
    }
  };

  const handlePullAll = async () => {
    const cleanUrl = url.trim().replace(/\/+$/, '');
    const cleanKey = anonKey.trim();
    if (!cleanUrl || !cleanKey) return;

    saveRuntimeSupabaseConfig({
      url: cleanUrl,
      anonKey: cleanKey,
      enabled: true,
    });
    setEnabled(true);

    setIsPulling(true);
    setFeedback(null);
    try {
      const ok = await onPullFromCloud();
      await runDiagnostics(cleanUrl, cleanKey);
      if (ok) {
        setFeedback({
          tone: 'ok',
          text: 'Data terbaru dari Supabase berhasil dimuat ke dalam aplikasi.',
        });
      } else {
        setFeedback({
          tone: 'warn',
          text: 'Database Supabase belum berisi data atau belum dapat diakses.',
        });
      }
    } finally {
      setIsPulling(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setSqlCopied(true);
      window.setTimeout(() => setSqlCopied(false), 2500);
    } catch {
      setFeedback({
        tone: 'warn',
        text: 'Gagal menyalin otomatis. Gunakan tombol Unduh schema.sql.',
      });
    }
  };

  const handleDownloadSql = () => {
    const blob = new Blob([SUPABASE_SCHEMA_SQL], {
      type: 'text/sql;charset=utf-8',
    });
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = 'schema.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(objUrl);
  };

  const currentResolved = resolveSupabaseConfig();

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      ariaLabelledBy="supabase-modal-title"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="supabase-modal-title"
              className="text-sm sm:text-base font-extrabold text-zinc-900 dark:text-zinc-100 truncate"
            >
              Pengaturan &amp; Sinkronisasi Database Supabase
            </h2>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
              Penyimpanan cloud PostgreSQL granular bebas bentrok antar pegawai
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pengaturan database Supabase"
          className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
        {/* Status Ringkas */}
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`inline-block w-2.5 h-2.5 rounded-full ${
                  currentResolved.enabled && diagnostics?.ok && diagnostics?.schemaReady
                    ? 'bg-emerald-500'
                    : currentResolved.enabled
                    ? 'bg-amber-500'
                    : 'bg-zinc-400'
                }`}
              />
              <span className="font-bold text-zinc-900 dark:text-zinc-100">
                Mode Aktif:{' '}
                {currentResolved.enabled
                  ? `Supabase Terpusat (${
                      currentResolved.source === 'env' ||
                      currentResolved.source === 'default'
                        ? 'Otomatis Semua Pengguna'
                        : 'Konfigurasi Server Admin'
                    })`
                  : 'Penyimpanan Lokal (sim_database.json)'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {diagnostics?.ok && (
                <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-zinc-200/70 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                  {diagnostics.latencyMs} ms
                </span>
              )}
              <button
                type="button"
                disabled={isTesting || !url.trim() || !anonKey.trim()}
                onClick={() => void runDiagnostics(url, anonKey)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isTesting ? 'Menguji...' : 'Cek Status Tabel'}</span>
              </button>
            </div>
          </div>

          {syncStatus.message && (
            <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
              Status terakhir: {syncStatus.message}
            </div>
          )}

          {diagnostics && diagnostics.ok && diagnostics.schemaReady && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-1">
              {[
                { label: 'Pegawai', val: diagnostics.counts.pegawai },
                { label: 'Renaksi', val: diagnostics.counts.renaksi },
                { label: 'Real. Kinerja', val: diagnostics.counts.realisasiKinerja },
                { label: 'Bulan SP2D', val: diagnostics.counts.realisasiAnggaran },
                { label: 'Uraian Tugas', val: diagnostics.counts.uraianTugas },
                { label: 'Narasi LKj', val: diagnostics.counts.lkjNarratives },
                { label: 'Slice Master', val: diagnostics.counts.stateSlices },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-2.5 py-2"
                >
                  <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 truncate">
                    {item.label}
                  </div>
                  <div className="text-sm font-mono font-extrabold tabular-nums text-zinc-900 dark:text-zinc-100">
                    {item.val}
                  </div>
                </div>
              ))}
            </div>
          )}

          {diagnostics && (!diagnostics.ok || !diagnostics.schemaReady) && (
            <div className="px-3 py-2 rounded-lg bg-amber-500/12 border border-amber-500/35 text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle
                className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{diagnostics.errorMessage}</span>
            </div>
          )}
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`px-3.5 py-2.5 rounded-xl border flex items-start gap-2 font-semibold ${
              feedback.tone === 'ok'
                ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-900 dark:text-emerald-200'
                : feedback.tone === 'warn'
                ? 'bg-amber-500/12 border-amber-500/35 text-amber-900 dark:text-amber-200'
                : 'bg-rose-500/12 border-rose-500/35 text-rose-900 dark:text-rose-200'
            }`}
          >
            {feedback.tone === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Form Konfigurasi Koneksi */}
        <form
          onSubmit={(e) => void handleSaveConfig(e)}
          className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-extrabold text-zinc-900 dark:text-zinc-100">
              1. Kredensial Proyek Supabase
            </div>
            <label className="inline-flex items-center gap-2 font-bold text-zinc-800 dark:text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="accent-amber-700"
              />
              <span>Aktifkan Sinkronisasi Supabase</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Project URL (`VITE_SUPABASE_URL`)
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://abcdefghijklm.supabase.co"
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Anon / Publishable Key (`VITE_SUPABASE_ANON_KEY`)
              </label>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={anonKey}
                  onChange={(e) => setAnonKey(e.target.value)}
                  placeholder="eyJhbGciOi... atau sb_publishable_..."
                  className="w-full pl-3 pr-9 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 font-mono text-xs text-zinc-900 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  aria-label={
                    showKey ? 'Sembunyikan kunci API' : 'Tampilkan kunci API'
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                >
                  {showKey ? (
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
            Koneksi ini bersifat <strong>terpusat oleh Admin</strong>: seluruh
            akun Pegawai dan perangkat lain otomatis membaca dan menyimpan ke 1
            database Supabase yang sama tanpa perlu mengatur koneksi
            masing-masing.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleResetRuntimeConfig}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold text-zinc-700 dark:text-zinc-300 bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kembalikan ke Default Proyek</span>
            </button>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90"
            >
              <span>Simpan Konfigurasi</span>
            </button>
          </div>
        </form>

        {/* Panel SQL Schema */}
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowSqlPanel((prev) => !prev)}
            className="w-full px-4 py-3 bg-stone-50 dark:bg-zinc-950 flex items-center justify-between gap-2 text-left font-extrabold text-zinc-900 dark:text-zinc-100"
          >
            <span className="inline-flex items-center gap-2">
              <FileCode2
                className="w-4 h-4 text-amber-700 dark:text-amber-400"
                aria-hidden="true"
              />
              <span>2. Inisialisasi Skema Tabel SQL (`supabase/schema.sql`)</span>
            </span>
            {showSqlPanel ? (
              <ChevronUp className="w-4 h-4 text-zinc-500" aria-hidden="true" />
            ) : (
              <ChevronDown
                className="w-4 h-4 text-zinc-500"
                aria-hidden="true"
              />
            )}
          </button>

          {showSqlPanel && (
            <div className="p-4 space-y-3 border-t border-zinc-200 dark:border-zinc-800">
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Jalankan sekali pada proyek Supabase baru: buka{' '}
                <strong>Supabase Dashboard &rarr; SQL Editor &rarr; New Query</strong>
                , tempel skrip SQL berikut, lalu klik <strong>Run</strong>.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopySql()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold bg-amber-700 hover:bg-amber-800 text-white"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {sqlCopied ? 'Skrip SQL Tersalin!' : 'Salin Skrip SQL'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSql}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700"
                >
                  <DownloadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unduh schema.sql</span>
                </button>
              </div>

              <pre className="max-h-48 overflow-auto p-3 rounded-xl bg-zinc-950 text-zinc-200 font-mono text-[11px] leading-relaxed border border-zinc-800">
                {SUPABASE_SCHEMA_SQL}
              </pre>
            </div>
          )}
        </div>

        {/* Panel Migrasi & Sinkronisasi */}
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
          <div className="font-extrabold text-zinc-900 dark:text-zinc-100">
            3. Migrasi &amp; Sinkronisasi Manual
          </div>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Gunakan <strong>Unggah Seluruh Data ke Supabase</strong> saat pertama
            kali memindahkan data dari lokal (`sim_database.json`) ke proyek
            Supabase. Setelah terisi, setiap penambahan atau pengeditan data oleh
            Admin maupun Pegawai akan tersimpan otomatis per baris.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isPushing || isPulling || !url.trim() || !anonKey.trim()}
              onClick={() => void handlePushAll()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold bg-amber-700 hover:bg-amber-800 text-white transition-colors disabled:opacity-50"
            >
              <UploadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isPushing
                  ? 'Mengunggah Data...'
                  : 'Unggah Seluruh Data ke Supabase'}
              </span>
            </button>

            <button
              type="button"
              disabled={isPushing || isPulling || !url.trim() || !anonKey.trim()}
              onClick={() => void handlePullAll()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 transition-colors disabled:opacity-50"
            >
              <DownloadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isPulling
                  ? 'Memuat dari Cloud...'
                  : 'Tarik Data Terbaru dari Supabase'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
