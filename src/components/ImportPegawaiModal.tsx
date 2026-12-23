/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  FileSpreadsheet,
  Upload,
  ClipboardPaste,
  Download,
  CheckCircle2,
  Save,
  Sparkles,
} from 'lucide-react';
import { MasterBidang, MasterPegawai } from '../types/master';
import { extractCsvFromXlsxFile } from '../utils/angkasData';
import { parseCsvMatrix } from '../utils/realisasiAnggaranData';
import { downloadXlsxFile } from '../utils/xlsxGenerator';
import { ModalPortal } from './ModalPortal';

interface ImportPegawaiModalProps {
  existingPegawai: MasterPegawai[];
  existingBidang: MasterBidang[];
  onClose: () => void;
  onImportSuccess: (newPegawaiList: MasterPegawai[], updatedBidangList: MasterBidang[]) => void;
}

interface ParsedPegawaiRow {
  nip: string;
  nama: string;
  noWhatsapp: string;
  email: string;
  jabatan: string;
  bidangNama: string;
  status: 'Aktif' | 'Tidak Aktif';
  passwordLogin: string;
  isValid: boolean;
  errorReason?: string;
  isExistingNip: boolean;
}

const SAMPLE_DATA = `NIP\tNama Lengkap\tNomor WhatsApp\tEmail\tJabatan\tBidang / Unit Kerja\tStatus (Aktif/Tidak Aktif)\tPassword Login
197111122024212001\tRisqiyah, S.Pd.I\t6281575546903\trisqiahys@gmail.com\tAnalis Pengembangan Kompetensi Pertama\tBidang Bangkom\tAktif\t197111122024212001`;

export const ImportPegawaiModal: React.FC<ImportPegawaiModalProps> = ({
  existingPegawai,
  existingBidang,
  onClose,
  onImportSuccess,
}) => {
  const [rawText, setRawText] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<ParsedPegawaiRow[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [updateExisting, setUpdateExisting] = useState<boolean>(true);
  const [activeInputTab, setActiveInputTab] = useState<'paste' | 'file'>('paste');

  const resolveBidang = (
    rawBidang: string,
    bidangPool: MasterBidang[]
  ): { id: string; nama: string; isNew: boolean } => {
    const clean = rawBidang.trim().toLowerCase();

    const matched = bidangPool.find((b) => {
      const bNama = b.nama.toLowerCase();
      const bSingkat = b.singkatan.toLowerCase();
      if (
        clean.includes('bangkom') &&
        (bNama.includes('kompetensi') || bSingkat.includes('pka') || bSingkat.includes('bangkom'))
      ) {
        return true;
      }
      if (clean.includes('ppik') || (clean.includes('pengadaan') && bNama.includes('pengadaan'))) {
        return true;
      }
      if (clean.includes('mutasi') || clean.includes('promosi')) {
        return true;
      }
      if (clean.includes('sekretariat') || clean.includes('umum')) {
        return true;
      }
      return bNama === clean || bSingkat === clean || bNama.includes(clean) || bSingkat.includes(clean);
    });

    if (matched) {
      return { id: matched.id, nama: matched.nama, isNew: false };
    }

    return {
      id: `bid-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      nama: rawBidang.trim() || 'Unit Kerja Umum',
      isNew: true,
    };
  };

  const handleParse = (text: string) => {
    const trimmedText = text.replace(/^\uFEFF/, '');
    if (!trimmedText.trim()) {
      setParsedRows([]);
      return;
    }

    const firstNonEmpty =
      trimmedText.split(/\r?\n/).find((l) => l.trim().length > 0) || '';

    let matrix: string[][] = [];
    if (firstNonEmpty.includes('\t')) {
      matrix = trimmedText
        .split(/\r?\n/)
        .map((line) => line.split('\t').map((cell) => cell.trim()))
        .filter((r) => r.some((c) => c !== ''));
    } else if (firstNonEmpty.includes(';')) {
      matrix = trimmedText
        .split(/\r?\n/)
        .map((line) => line.split(';').map((cell) => cell.trim()))
        .filter((r) => r.some((c) => c !== ''));
    } else if (firstNonEmpty.includes(',')) {
      matrix = parseCsvMatrix(trimmedText);
    } else {
      matrix = trimmedText
        .split(/\r?\n/)
        .map((line) => line.split(/\s{2,}/).map((cell) => cell.trim()))
        .filter((r) => r.some((c) => c !== ''));
    }

    if (matrix.length === 0) {
      setParsedRows([]);
      return;
    }

    const rows: ParsedPegawaiRow[] = [];
    const firstRowLower = matrix[0].join(' ').toLowerCase();
    const hasHeader =
      firstRowLower.includes('nip') ||
      firstRowLower.includes('nama') ||
      firstRowLower.includes('whatsapp');

    const startIndex = hasHeader ? 1 : 0;

    for (let i = startIndex; i < matrix.length; i++) {
      const parts = matrix[i];
      if (!parts || parts.every((c) => !c.trim())) continue;

      const nip = parts[0]?.trim() || '';
      const nama = parts[1]?.trim() || '';
      const noWhatsapp = parts[2]?.trim() || '';
      const email = parts[3]?.trim() || '';
      const jabatan = parts[4]?.trim() || '';
      const bidangNama = parts[5]?.trim() || '';
      const rawStatus = parts[6]?.trim() || 'Aktif';
      const passwordLogin = parts[7]?.trim() || nip;

      const isValid = Boolean(nip && nama);
      const isExistingNip = existingPegawai.some(
        (p) => p.nip.replace(/\s+/g, '') === nip.replace(/\s+/g, '')
      );

      let errorReason: string | undefined;
      if (!nip) {
        errorReason = 'NIP wajib diisi';
      } else if (!nama) {
        errorReason = 'Nama Lengkap wajib diisi';
      }

      const status: 'Aktif' | 'Tidak Aktif' =
        rawStatus.toLowerCase().includes('tidak') ||
        rawStatus.toLowerCase() === 'nonaktif'
          ? 'Tidak Aktif'
          : 'Aktif';

      rows.push({
        nip,
        nama,
        noWhatsapp,
        email,
        jabatan: jabatan || 'Staf / Fungsional',
        bidangNama: bidangNama || 'Sekretariat',
        status,
        passwordLogin,
        isValid,
        errorReason,
        isExistingNip,
      });
    }

    setParsedRows(rows);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setFileError(null);
    setRawText(val);
    handleParse(val);
  };

  const handleUseSample = () => {
    setFileError(null);
    setRawText(SAMPLE_DATA);
    handleParse(SAMPLE_DATA);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    try {
      const lower = file.name.toLowerCase();
      const content = lower.endsWith('.xlsx')
        ? await extractCsvFromXlsxFile(file)
        : await file.text();
      if (content) {
        setRawText(content);
        handleParse(content);
      }
    } catch (err) {
      setFileError(
        err instanceof Error
          ? err.message
          : 'Gagal membaca file Excel yang dipilih.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadTemplate = () => {
    downloadXlsxFile('Template_Import_Pegawai_SKPD.xlsx', [
      {
        name: 'Master Pegawai',
        headers: [
          'NIP',
          'Nama Lengkap',
          'Nomor WhatsApp',
          'Email',
          'Jabatan',
          'Bidang / Unit Kerja',
          'Status (Aktif/Tidak Aktif)',
          'Password Login',
        ],
        rows: [
          [
            '197111122024212001',
            'Risqiyah, S.Pd.I',
            '6281575546903',
            'risqiahys@gmail.com',
            'Analis Pengembangan Kompetensi Pertama',
            'Bidang Bangkom',
            'Aktif',
            '197111122024212001',
          ],
        ],
        colWidths: [22, 28, 18, 26, 36, 24, 20, 22],
      },
    ]);
  };

  const handleCommitImport = () => {
    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) return;

    const newBidangList = [...existingBidang];
    const newPegawaiList = [...existingPegawai];

    validRows.forEach((row) => {
      const { id: bidangId, nama: bidangNama, isNew } = resolveBidang(
        row.bidangNama,
        newBidangList
      );

      if (
        isNew &&
        !newBidangList.some(
          (b) => b.id === bidangId || b.nama.toLowerCase() === bidangNama.toLowerCase()
        )
      ) {
        newBidangList.push({
          id: bidangId,
          kode: `0${newBidangList.length + 1}`,
          nama: bidangNama,
          singkatan: bidangNama.replace(/^Bidang\s+/i, ''),
          kepalaBidang: row.nama,
          nipKepala: row.nip,
          jumlahPegawai: 1,
          deskripsi: `Unit kerja ${bidangNama} SKPD.`,
          subkegiatanKodes: [],
        });
      }

      const existingIdx = newPegawaiList.findIndex(
        (p) => p.nip.replace(/\s+/g, '') === row.nip.replace(/\s+/g, '')
      );

      const pegawaiData: MasterPegawai = {
        id:
          existingIdx >= 0
            ? newPegawaiList[existingIdx].id
            : `peg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        nip: row.nip,
        nama: row.nama,
        jabatan: row.jabatan,
        bidangId,
        bidangNama,
        peran: 'PPTK',
        email: row.email || `${row.nip.replace(/\s+/g, '')}@pemda.go.id`,
        telepon: row.noWhatsapp || '0812-0000-0000',
        noWhatsapp: row.noWhatsapp,
        passwordLogin: row.passwordLogin,
        status: row.status,
        subkegiatanKodes: existingIdx >= 0 ? newPegawaiList[existingIdx].subkegiatanKodes : [],
      };

      if (existingIdx >= 0) {
        if (updateExisting) {
          newPegawaiList[existingIdx] = pegawaiData;
        }
      } else {
        newPegawaiList.push(pegawaiData);
      }
    });

    onImportSuccess(newPegawaiList, newBidangList);
    onClose();
  };

  const validCount = parsedRows.filter((r) => r.isValid).length;
  const invalidCount = parsedRows.filter((r) => !r.isValid).length;

  return (
    <ModalPortal
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      ariaLabelledBy="import-pegawai-title"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-zinc-900 text-white border-b border-zinc-800 flex items-start justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-700 flex items-center justify-center text-white shrink-0 shadow-xs">
            <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
                Data Master Pegawai
              </span>
              <span className="text-xs text-zinc-300">Format Excel (.xlsx) &amp; Copy-Paste</span>
            </div>
            <h2
              id="import-pegawai-title"
              className="text-base sm:text-lg font-bold text-zinc-100 truncate mt-0.5"
            >
              Import Data Pegawai &amp; Akun Login
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup jendela import"
          className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-all duration-150 active:scale-95 shrink-0"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Input Method Switcher & Template Downloader */}
      <div className="px-5 py-2.5 bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveInputTab('paste')}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors ${
              activeInputTab === 'paste'
                ? 'bg-amber-700 text-white shadow-xs'
                : 'text-zinc-700 dark:text-zinc-300 hover:bg-stone-200 dark:hover:bg-zinc-800'
            }`}
          >
            <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tempel dari Excel (Copy-Paste)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveInputTab('file')}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors ${
              activeInputTab === 'file'
                ? 'bg-amber-700 text-white shadow-xs'
                : 'text-zinc-700 dark:text-zinc-300 hover:bg-stone-200 dark:hover:bg-zinc-800'
            }`}
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Unggah Excel (.xlsx)</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUseSample}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>Isi Contoh Data</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-700 flex items-center gap-1"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>Unduh Template (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Scrollable Content Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {/* Format Instruction Box */}
        <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs">
          <span className="font-bold text-zinc-900 dark:text-zinc-100">
            Format Kolom Excel yang Didukung:
          </span>
          <div className="mt-1.5 font-mono text-[11px] text-amber-800 dark:text-amber-300 bg-white dark:bg-zinc-900 p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
            NIP | Nama Lengkap | Nomor WhatsApp | Email | Jabatan | Bidang / Unit Kerja | Status | Password Login
          </div>
          <p className="mt-1.5 text-zinc-600 dark:text-zinc-400 text-[11px]">
            Pilih baris dari file Excel / Spreadsheet lalu tekan{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-mono text-[10px]">
              Ctrl+C
            </kbd>
            , kemudian tempelkan (
            <kbd className="px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-mono text-[10px]">
              Ctrl+V
            </kbd>
            ) pada kotak input di bawah.
          </p>
        </div>

        {/* Paste Input Area */}
        {activeInputTab === 'paste' && (
          <div>
            <label
              htmlFor="raw-pegawai-input"
              className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200 mb-1"
            >
              Area Tempel Teks Spreadsheet (Tab-Delimited):
            </label>
            <textarea
              id="raw-pegawai-input"
              rows={5}
              value={rawText}
              onChange={handleTextChange}
              placeholder="Tempel data Excel di sini... (contoh: 197111122024212001   Risqiyah, S.Pd.I   6281575546903   risqiahys@gmail.com   ...)"
              className="w-full p-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 font-mono text-xs focus:border-amber-500"
            />
          </div>
        )}

        {/* File Upload Area */}
        {activeInputTab === 'file' && (
          <div className="p-6 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 text-center space-y-2">
            <Upload className="w-8 h-8 mx-auto text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
              Pilih file Microsoft Excel (.xlsx) dari perangkat Anda
            </div>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
              Gunakan template Excel (.xlsx) atau salin baris dari Excel ke tab Tempel langsung
            </p>
            <input
              type="file"
              accept=".xlsx"
              onChange={(e) => void handleFileUpload(e)}
              className="block mx-auto text-xs text-zinc-700 dark:text-zinc-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-amber-700 file:text-white hover:file:bg-amber-800"
            />
            {fileError && (
              <div className="text-xs text-rose-600 dark:text-rose-400 font-semibold pt-1">
                {fileError}
              </div>
            )}
          </div>
        )}

        {/* Parsing Results & Options */}
        {parsedRows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  Hasil Pratinjau Data:
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                  {validCount} baris valid
                </span>
                {invalidCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">
                    {invalidCount} tidak valid
                  </span>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={updateExisting}
                  onChange={(e) => setUpdateExisting(e.target.checked)}
                  className="rounded border-zinc-300 text-amber-600 focus:ring-amber-500"
                />
                <span>Perbarui data jika NIP sudah ada di sistem</span>
              </label>
            </div>

            {/* Preview Table */}
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-xs">
              <div className="overflow-x-auto max-h-60">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="sticky top-0 bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">NIP</th>
                      <th className="py-2.5 px-3 font-semibold">Nama Lengkap</th>
                      <th className="py-2.5 px-3 font-semibold">WhatsApp &amp; Email</th>
                      <th className="py-2.5 px-3 font-semibold">Jabatan</th>
                      <th className="py-2.5 px-3 font-semibold">Bidang / Unit Kerja</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Status</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Password</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                    {parsedRows.map((row, idx) => (
                      <tr
                        key={idx}
                        className={`hover:bg-amber-50/20 dark:hover:bg-amber-950/10 ${
                          !row.isValid ? 'bg-rose-50/40 dark:bg-rose-950/20' : ''
                        }`}
                      >
                        <td className="py-2 px-3 font-mono font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                          {row.nip}
                          {row.isExistingNip && (
                            <span className="block text-[9px] font-sans text-amber-600 dark:text-amber-400">
                              (Sudah terdaftar)
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                          {row.nama}
                        </td>
                        <td className="py-2 px-3 text-zinc-700 dark:text-zinc-300 whitespace-nowrap font-mono text-[11px]">
                          <div>WA: {row.noWhatsapp || '-'}</div>
                          <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                            {row.email || '-'}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-zinc-800 dark:text-zinc-200">{row.jabatan}</td>
                        <td className="py-2 px-3 text-zinc-800 dark:text-zinc-200">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700">
                            {row.bidangNama}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                              row.status === 'Aktif'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-400 text-center whitespace-nowrap">
                          ••••••••
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Footer */}
      <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs shrink-0">
        <div className="text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <span>Data yang diimpor akan langsung tersimpan di Master Data SKPD.</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700 transition-all duration-150 active:scale-95"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={validCount === 0}
            onClick={handleCommitImport}
            className="min-h-10 px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150 active:scale-95 flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simpan &amp; Terapkan {validCount} Pegawai</span>
          </button>
        </div>
      </div>
    </ModalPortal>
  );
};
