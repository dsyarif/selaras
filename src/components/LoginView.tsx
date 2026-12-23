/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Eye,
  EyeOff,
  Lock,
  User,
  Sun,
  Moon,
  ChevronDown,
  ChevronUp,
  Search,
  CheckCircle2,
} from 'lucide-react';
import { MasterPegawai } from '../types/master';
import {
  authenticateUser,
  AuthSession,
  DEFAULT_ADMIN_PASSWORD,
  DEFAULT_ADMIN_USERNAME,
} from '../utils/authSession';
import { SelarasLogo } from './SelarasLogo';

interface LoginViewProps {
  pegawaiList: MasterPegawai[];
  programCount: number;
  isDark: boolean;
  setIsDark: (dark: boolean) => void;
  onLoginSuccess: (session: AuthSession) => void;
}

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

export const LoginView: React.FC<LoginViewProps> = ({
  pegawaiList,
  programCount,
  isDark,
  setIsDark,
  onLoginSuccess,
}) => {
  const [identifier, setIdentifier] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [errorShakeKey, setErrorShakeKey] = useState<number>(0);
  const [showAccountHelper, setShowAccountHelper] = useState<boolean>(false);
  const [helperSearch, setHelperSearch] = useState<string>('');

  const activePegawai = useMemo(
    () =>
      [...pegawaiList]
        .filter((p) => p.status !== 'Pensiun' && p.status !== 'Tidak Aktif')
        .sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
    [pegawaiList]
  );

  const filteredHelperPegawai = useMemo(() => {
    const q = helperSearch.trim().toLowerCase();
    if (!q) return activePegawai.slice(0, 12);
    return activePegawai
      .filter(
        (p) =>
          p.nama.toLowerCase().includes(q) ||
          p.nip.toLowerCase().includes(q) ||
          p.bidangNama.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [activePegawai, helperSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const result = authenticateUser(identifier, password, pegawaiList);
    if (!result.ok || !result.session) {
      setErrorMsg(result.error || 'Gagal masuk ke sistem.');
      setErrorShakeKey((k) => k + 1);
      return;
    }
    onLoginSuccess(result.session);
  };

  const handleQuickFillAdmin = () => {
    setIdentifier(DEFAULT_ADMIN_USERNAME);
    setPassword(DEFAULT_ADMIN_PASSWORD);
    setErrorMsg('');
  };

  const handleQuickFillPegawai = (peg: MasterPegawai) => {
    const cleanNip = peg.nip.replace(/\s+/g, '');
    setIdentifier(cleanNip);
    setPassword((peg.passwordLogin || cleanNip).trim());
    setErrorMsg('');
  };

  const flowNodes = ['Renstra', 'Renja', 'Renaksi', 'Realisasi', 'PK', 'LKj'];

  return (
    <div className="min-h-dvh w-full bg-stone-200/70 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex items-center justify-center p-3 sm:p-6 lg:p-10 relative overflow-x-hidden">
      {/* Subtle Top-Right Theme Toggle */}
      <button
        type="button"
        onClick={() => setIsDark(!isDark)}
        aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
        className="fixed top-3 right-3 sm:top-6 sm:right-6 z-20 min-h-9 px-3 inline-flex items-center gap-2 rounded-xl text-xs font-semibold bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shadow-xs"
      >
        {isDark ? (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            <span className="hidden sm:inline">Terang</span>
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5 text-zinc-600" aria-hidden="true" />
            <span className="hidden sm:inline">Gelap</span>
          </>
        )}
      </button>

      {/* Centered 2/3 Rounded Card Container */}
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: EASE_SMOOTH }}
        className="w-full md:w-[86%] lg:w-[68%] max-w-4xl rounded-2xl sm:rounded-3xl overflow-hidden bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 shadow-xl grid grid-cols-1 lg:grid-cols-12"
      >
        {/* Left Brand Panel (5/12) */}
        <section className="relative lg:col-span-5 bg-zinc-950 text-zinc-100 p-5 sm:p-8 flex flex-col justify-between overflow-hidden">
          {/* Purposeful Cascading Alignment SVG Motif */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 540"
            className="pointer-events-none select-none absolute inset-0 w-full h-full opacity-30"
            preserveAspectRatio="xMidYMid slice"
          >
            <motion.path
              d="M -20 90 C 120 90, 140 210, 260 210 C 330 210, 360 280, 420 280"
              fill="none"
              stroke="#d97706"
              strokeWidth="1.2"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.6 }}
              transition={{ duration: 1.3, ease: EASE_SMOOTH }}
            />
            <motion.path
              d="M -10 380 C 120 380, 180 310, 300 310 C 350 310, 380 370, 420 370"
              fill="none"
              stroke="#b45309"
              strokeWidth="1"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.45 }}
              transition={{ duration: 1.5, delay: 0.2, ease: EASE_SMOOTH }}
            />
            <motion.circle
              cx="260"
              cy="210"
              r="3.5"
              fill="#f59e0b"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 0.75 }}
              transition={{ delay: 0.85, duration: 0.35 }}
            />
          </svg>

          <div className="relative z-10 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE_SMOOTH }}
              className="flex items-center gap-2.5"
            >
              <img
                src="/logo-kota-pekalongan.png"
                alt="Lambang Kota Pekalongan"
                className="w-7 h-9 object-contain shrink-0"
              />
              <div className="h-7 w-px bg-zinc-800" />
              <SelarasLogo className="w-8 h-8 rounded-xl shrink-0" />
              <div>
                <div className="text-base font-extrabold tracking-tight text-white leading-tight">
                  SELARAS
                </div>
                <div className="text-[10px] text-amber-300/90 font-medium">
                  BKPSDM Kota Pekalongan
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1, ease: EASE_SMOOTH }}
              className="space-y-1.5 sm:space-y-2.5"
            >
              <h1 className="text-base sm:text-2xl font-extrabold tracking-tight text-white leading-snug">
                Sistem Evaluasi, Perencanaan, Anggaran &amp; Realisasi Kinerja
              </h1>
              <p className="hidden sm:block text-xs text-zinc-400 leading-relaxed">
                Satu ruang kerja terpadu dari Renstra hingga pelaporan capaian
                kinerja, Perjanjian Kinerja (PK), dan Laporan Kinerja (LKj).
              </p>
            </motion.div>

            {/* Animated Flow Pills */}
            <div className="hidden sm:flex flex-wrap items-center gap-1.5">
              {flowNodes.map((step, idx) => (
                <motion.span
                  key={step}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.3,
                    delay: 0.25 + idx * 0.06,
                    ease: EASE_SMOOTH,
                  }}
                  className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-zinc-900 text-zinc-200 border border-zinc-800"
                >
                  {step}
                </motion.span>
              ))}
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5, duration: 0.4 }}
            className="hidden sm:flex relative z-10 pt-6 mt-8 border-t border-zinc-800/80 items-center gap-5 text-[11px] text-zinc-400"
          >
            <div>
              <span className="font-mono font-bold text-zinc-100 tabular-nums">
                {activePegawai.length}
              </span>{' '}
              pegawai aktif
            </div>
            <div>
              <span className="font-mono font-bold text-zinc-100 tabular-nums">
                {programCount}
              </span>{' '}
              program Renstra
            </div>
          </motion.div>
        </section>

        {/* Right Sign-In Panel (7/12) */}
        <section className="lg:col-span-7 p-5 sm:p-9 flex flex-col justify-center space-y-5">
          <motion.div
            key={errorShakeKey}
            animate={
              errorShakeKey > 0 ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }
            }
            transition={{ duration: 0.35 }}
            className="space-y-5"
          >
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">
                Masuk ke Akun Anda
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                Masukkan NIP pegawai atau username admin untuk mengakses ruang
                kerja Anda.
              </p>
            </div>

            <AnimatePresence mode="wait">
              {errorMsg && (
                <motion.div
                  key="login-error"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-300"
                >
                  {errorMsg}
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5"
                >
                  NIP Pegawai / Username Admin
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Contoh: 197608142000032002 atau admin"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-600 transition-shadow"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Default pegawai: NIP tanpa spasi"
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-600 transition-shadow"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? 'Sembunyikan kata sandi'
                        : 'Tampilkan kata sandi'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.985 }}
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl text-sm font-bold bg-amber-700 hover:bg-amber-800 text-white transition-colors"
              >
                Masuk
              </motion.button>
            </form>
          </motion.div>

          {/* Compact Expandable Account Picker */}
          <div className="border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-stone-50/70 dark:bg-zinc-950/60">
            <button
              type="button"
              onClick={() => setShowAccountHelper((prev) => !prev)}
              aria-expanded={showAccountHelper}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800/50 transition-colors"
            >
              <span>Panduan Akses &amp; Pilih Akun Terdaftar</span>
              {showAccountHelper ? (
                <ChevronUp className="w-4 h-4 text-zinc-500" aria-hidden="true" />
              ) : (
                <ChevronDown
                  className="w-4 h-4 text-zinc-500"
                  aria-hidden="true"
                />
              )}
            </button>

            <AnimatePresence initial={false}>
              {showAccountHelper && (
                <motion.div
                  key="account-helper-body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: EASE_SMOOTH }}
                  className="overflow-hidden"
                >
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                      <div>
                        <div className="font-bold text-zinc-900 dark:text-zinc-100">
                          Admin SKPD
                        </div>
                        <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                          {DEFAULT_ADMIN_USERNAME} / {DEFAULT_ADMIN_PASSWORD}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleQuickFillAdmin}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90"
                      >
                        Isi Form
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <div className="relative">
                        <Search
                          className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="text"
                          value={helperSearch}
                          onChange={(e) => setHelperSearch(e.target.value)}
                          placeholder="Cari nama atau NIP pegawai..."
                          className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
                        />
                      </div>

                      <div className="max-h-36 overflow-y-auto divide-y divide-zinc-200/70 dark:divide-zinc-800 rounded-xl border border-zinc-200 dark:border-zinc-800">
                        {filteredHelperPegawai.map((p) => (
                          <div
                            key={p.id}
                            className="px-2.5 py-1.5 flex items-center justify-between gap-2 bg-white dark:bg-zinc-900 hover:bg-stone-50 dark:hover:bg-zinc-800/60"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                {p.nama}
                              </div>
                              <div className="text-[10px] text-zinc-600 dark:text-zinc-400 truncate">
                                <span className="font-mono">{p.nip}</span> ·{' '}
                                {p.statusKepegawaian || 'PNS'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleQuickFillPegawai(p)}
                              className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25"
                            >
                              <CheckCircle2
                                className="w-3 h-3"
                                aria-hidden="true"
                              />
                              <span>Pilih</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </motion.div>
    </div>
  );
};
