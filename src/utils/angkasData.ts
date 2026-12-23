/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AngkasDatabaseState,
  AngkasRecord,
  RenjaDatabaseState,
  RenjaTahapanType,
  RenstraProgram,
} from '../types/renstra';
import { saveToDiskDatabase } from './diskStorage';

export const ANGKAS_STORAGE_KEY = 'sim_renstra_angkas_db_v1';

export const MONTH_SHORT_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const MONTH_FULL_LABELS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const SAMPLE_ATTACHED_ANGKAS_CSV = `Kode,Sub Kegiatan,Total,Jan,Feb,Mar,Apr,Mei,Jun,Jul,Agu,Sep,Okt,Nov,Des
5.03.01.2.01.0001,Penyusunan Dokumen Perencanaan Perangkat Daerah,790000,230000,0,0,230000,0,0,330000,0,0,0,0,0
5.03.01.2.01.0002,Koordinasi dan Penyusunan Dokumen RKA-SKPD,869000,0,0,0,0,0,0,639000,0,230000,0,0,0
5.03.01.2.01.0007,Evaluasi Kinerja Perangkat Daerah,10302000,1000000,1000000,1200000,842000,950000,900000,700000,700000,700000,1610000,700000,0
5.03.01.2.02.0001,Penyediaan Gaji dan Tunjangan ASN,3324279000,473278000,236625000,479335000,236625000,236624000,478834000,236624000,236624000,236624000,236624000,236462000,0
5.03.01.2.02.0005,Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD,673000,0,673000,0,0,0,0,0,0,0,0,0,0
5.03.01.2.06.0001,Penyediaan Komponen Instalasi Listrik/Penerangan Bangunan Kantor,2000000,0,0,0,0,0,0,0,0,1000000,500000,500000,0
5.03.01.2.06.0002,Penyediaan Peralatan dan Perlengkapan Kantor,54033000,1250000,750000,420000,0,1750000,0,420000,683000,1002000,46643000,1115000,0
5.03.01.2.06.0003,Penyediaan Peralatan Rumah Tangga,3000000,0,360000,0,0,150000,0,210000,100000,1274000,906000,0,0
5.03.01.2.06.0004,Penyediaan Bahan Logistik Kantor,27437000,1560000,1510000,1005000,1510000,2083000,2010000,2060000,2010000,4010000,4017000,3902000,1760000
5.03.01.2.06.0005,Penyediaan Barang Cetakan dan Penggandaan,4248000,150000,248000,940000,310000,410000,230000,310000,410000,310000,310000,310000,310000
5.03.01.2.06.0009,Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD,95397000,8034000,8000000,8000000,8000000,8000000,8000000,8000000,8000000,8000000,8190000,8000000,7173000
5.03.01.2.08.0001,Penyediaan Jasa Surat Menyurat,800000,40000,140000,160000,40000,40000,40000,140000,40000,40000,40000,40000,40000
5.03.01.2.08.0002,"Penyediaan Jasa Komunikasi, Sumber Daya Air dan Listrik",150422000,13669500,13667500,13667500,13667500,13667500,13667500,13667500,13667500,13667500,9137500,9137500,9137500
5.03.01.2.08.0004,Penyediaan Jasa Pelayanan Umum Kantor,264264000,21416000,21269000,26651000,21269000,33219000,42461000,21269000,21269000,21269000,21269000,12903000,0
5.03.01.2.09.0001,"Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, dan Pajak Kendaraan Perorangan Dinas atau Kendaraan Dinas Jabatan",31160000,1079000,3579000,2179000,1879000,4679000,3129000,1079000,3379000,2225000,3725000,3079000,1149000
5.03.01.2.09.0009,Pemeliharaan/Rehabilitasi Gedung Kantor dan Bangunan Lainnya,158067000,80000,1830000,80000,730000,1830000,6942088,1379000,750000,700000,1308000,142437912,0
5.03.01.2.09.0010,Pemeliharaan/Rehabilitasi Sarana dan Prasarana Gedung Kantor atau Bangunan Lainnya,4565000,0,0,1500000,365000,0,1000000,0,500000,1000000,0,200000,0
5.03.02.2.01.0003,Koordinasi dan Fasilitasi Pengadaan PNS dan PPPK,408000,208000,0,0,200000,0,0,0,0,0,0,0,0
5.03.02.2.01.0010,Pengelolaan Sistem Informasi Kepegawaian,28562000,2329000,2329000,2329000,2329000,2329000,2329000,2331000,2329000,2329000,2941000,2329000,2329000
5.03.02.2.02.0001,Pengelolaan Mutasi ASN,80735000,2010000,4421250,1550000,7083500,397750,1700000,8157750,1550000,0,20531250,33333500,0
5.03.02.2.02.0002,Pengelolaan Kenaikan Pangkat ASN,23637000,1375000,1684250,1375000,1651250,1375000,1375000,7650000,1375000,1375000,1651500,1375000,1375000
5.03.02.2.02.0003,Pengelolaan Promosi ASN,9152000,2288000,0,0,2288000,0,0,2288000,0,0,2288000,0,0
5.03.02.2.03.0004,Pengelolaan Pendidikan Lanjutan ASN,20000000,0,0,0,0,0,0,0,0,0,0,20000000,0
5.03.02.2.04.0004,Pengelolaan Pemberian Penghargaan bagi Pegawai,1000000,0,0,0,0,0,0,0,370000,312000,6000,312000,0
5.03.02.2.04.0007,Pembinaan Disiplin ASN,26340000,3573000,1375000,1375000,2403000,1375000,1412000,2403000,1375000,3715000,4584000,1375000,1375000
5.04.02.2.01.0003,"Penyelenggaraan Pengembangan Kompetensi Teknis Umum, Inti, dan Pilihan bagi Jabatan Administrasi Penyelenggara Urusan Pemerintahan Konkuren, Perangkat Daerah Penunjang, dan Urusan Pemerintahan Umum",376135000,0,104000,2500000,130000,0,2911500,0,0,23885000,178897000,167707500,0
5.04.02.2.02.0007,"Penyelenggaraan Pengembangan Kompetensi bagi Pimpinan Daerah, Jabatan Pimpinan Tinggi, Jabatan Fungsional, Kepemimpinan, dan Prajabatan",6500000,0,0,0,0,6500000,0,0,0,0,0,0,0`;

export function makeAngkasKey(year: number, subkegiatanKode: string): string {
  return `${year}__${subkegiatanKode.trim()}`;
}

export function formatIDR(value: number): string {
  const num = Number.isFinite(value) ? Math.round(value) : 0;
  return `Rp ${num.toLocaleString('id-ID')}`;
}

export interface AngkasBreakdown {
  months: number[]; // 12 bulan (Jan..Des)
  total: number;
  semester: [number, number]; // [Sem I (Jan-Jun), Sem II (Jul-Des)]
  padaTw: [number, number, number, number]; // [TW I, TW II, TW III, TW IV]
  sdTw: [number, number, number, number]; // [s.d. TW I, s.d. TW II, s.d. TW III, s.d. TW IV]
}

export function normalizeMonths(months?: number[]): number[] {
  const arr = Array.isArray(months) ? months.slice(0, 12) : [];
  while (arr.length < 12) {
    arr.push(0);
  }
  return arr.map((v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v)) : 0));
}

export function calculateAngkasBreakdown(rawMonths?: number[]): AngkasBreakdown {
  const months = normalizeMonths(rawMonths);
  const tw1 = months[0] + months[1] + months[2];
  const tw2 = months[3] + months[4] + months[5];
  const tw3 = months[6] + months[7] + months[8];
  const tw4 = months[9] + months[10] + months[11];

  const sem1 = tw1 + tw2;
  const sem2 = tw3 + tw4;
  const total = sem1 + sem2;

  const sdTw1 = tw1;
  const sdTw2 = tw1 + tw2;
  const sdTw3 = tw1 + tw2 + tw3;
  const sdTw4 = total;

  return {
    months,
    total,
    semester: [sem1, sem2],
    padaTw: [tw1, tw2, tw3, tw4],
    sdTw: [sdTw1, sdTw2, sdTw3, sdTw4],
  };
}

export function splitPaguEvenlyMonths(pagu: number): number[] {
  if (!Number.isFinite(pagu) || pagu <= 0) return Array(12).fill(0);
  const base = Math.floor(pagu / 12);
  const remainder = Math.round(pagu - base * 12);
  const months = Array(12).fill(base);
  // Tambahkan sisa pembagian pada bulan pertama (Januari) agar total persis sama
  months[0] += remainder;
  return months;
}

export function createInitialAngkasState(): AngkasDatabaseState {
  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    penetapan: {},
    perubahan: {},
  };
}

export function loadAngkasFromStorage(): AngkasDatabaseState {
  if (typeof window === 'undefined') {
    return createInitialAngkasState();
  }
  try {
    const raw = localStorage.getItem(ANGKAS_STORAGE_KEY);
    if (!raw) return createInitialAngkasState();
    const parsed = JSON.parse(raw) as AngkasDatabaseState;
    if (parsed && parsed.penetapan && parsed.perubahan) {
      return parsed;
    }
  } catch (e) {
    console.warn('Gagal memuat database Angkas:', e);
  }
  return createInitialAngkasState();
}

export function saveAngkasToStorage(
  state: AngkasDatabaseState,
  syncDisk = true
): AngkasDatabaseState {
  const updated: AngkasDatabaseState = {
    ...state,
    lastUpdated: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(ANGKAS_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn('Gagal menyimpan Angkas ke localStorage:', e);
    }
    if (syncDisk) {
      void saveToDiskDatabase({ angkasState: updated });
    }
  }
  return updated;
}

/**
 * Parser baris CSV / TSV yang menangani tanda kutip ganda (misal nama sub kegiatan yang mengandung koma)
 */
export function parseDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function cleanNumberToken(val: string | undefined): number {
  if (!val) return 0;
  const trimmed = val.trim();
  if (!trimmed || trimmed === '-') return 0;
  // Hilangkan Rp, spasi
  const cleaned = trimmed.replace(/[Rp\s]/gi, '');
  // Jika hanya digit dan titik sebagai ribuan (misal 1.250.000) vs angka biasa (1250000)
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    const num = Number(normalized);
    return Number.isFinite(num) ? Math.round(num) : 0;
  }
  const digitsOnly = cleaned.replace(/[^0-9.-]/g, '');
  const num = Number(digitsOnly);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
}

export type AngkasImportMatchStatus =
  | 'matched' // Kode ditemukan di katalog, aktif di Renja, dan Total Angkas == Pagu Renja
  | 'pagu_zero_in_renja' // Kode ada di Renstra, tetapi di Renja tahapan ini Pagu masih Rp 0 (belum aktif)
  | 'pagu_mismatch' // Kode aktif di Renja, tetapi Total Angkas != Pagu Renja saat ini
  | 'sum_mismatch' // Jumlah Jan..Des di file tidak sama dengan kolom Total di file
  | 'not_found'; // Kode Sub Kegiatan tidak ditemukan di katalog Renstra

export interface ParsedAngkasImportRow {
  rowNumber: number;
  kode: string;
  namaCsv: string;
  namaRenstra?: string;
  totalCsv: number;
  months: number[];
  sumMonths: number;
  paguRenjaCurrent: number;
  paguRenstraProjection: number;
  status: AngkasImportMatchStatus;
  statusMessages: string[];
  existsInCatalog: boolean;
}

export function parseAndValidateAngkasImport(
  rawText: string,
  programs: RenstraProgram[],
  renjaState: RenjaDatabaseState,
  year: number,
  tahapan: RenjaTahapanType
): ParsedAngkasImportRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];

  // Buat peta katalog Sub Kegiatan dari Renstra
  const catalogMap = new Map<
    string,
    { kode: string; nama: string; paguRenstra: number }
  >();
  for (const prog of programs) {
    for (const ind of prog.indikatorList) {
      for (const keg of ind.kegiatans) {
        for (const sub of keg.subkegiatans) {
          catalogMap.set(sub.kode.trim(), {
            kode: sub.kode.trim(),
            nama: sub.nama,
            paguRenstra: Number(sub.pagu[year] ?? 0),
          });
        }
      }
    }
  }

  const renjaBucket =
    tahapan === 'Penetapan' ? renjaState.penetapan : renjaState.perubahan;

  const results: ParsedAngkasImportRow[] = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    // Deteksi delimiter: tab vs semicolon vs comma
    const tabCount = (line.match(/\t/g) || []).length;
    const semiCount = (line.match(/;/g) || []).length;
    const delimiter = tabCount >= 3 ? '\t' : semiCount >= 3 ? ';' : ',';

    const cols = parseDelimitedLine(line, delimiter);
    if (cols.length < 3) continue;

    const firstCol = cols[0].replace(/^["']|["']$/g, '').trim();
    // Lewati baris header
    if (
      idx === 0 &&
      (firstCol.toLowerCase() === 'kode' ||
        firstCol.toLowerCase().includes('kode'))
    ) {
      continue;
    }

    const kode = firstCol;
    if (!kode) continue;

    const namaCsv = (cols[1] || '').replace(/^["']|["']$/g, '').trim();

    // Format kolom sesuai lampiran Excel:
    // Kode (0), Sub Kegiatan (1), Total (2), Jan (3) .. Des (14)
    // Namun jika hanya ada 14 kolom (Kode, Sub Kegiatan, Jan..Des tanpa Total), kita deteksi juga:
    let totalCsv = 0;
    let months: number[] = [];

    if (cols.length >= 15) {
      totalCsv = cleanNumberToken(cols[2]);
      months = cols.slice(3, 15).map((c) => cleanNumberToken(c));
    } else if (cols.length === 14) {
      months = cols.slice(2, 14).map((c) => cleanNumberToken(c));
      totalCsv = months.reduce((a, b) => a + b, 0);
    } else {
      totalCsv = cleanNumberToken(cols[2]);
      const rawMonths = cols.slice(3, 15).map((c) => cleanNumberToken(c));
      months = normalizeMonths(rawMonths);
    }

    months = normalizeMonths(months);
    const sumMonths = months.reduce((a, b) => a + b, 0);
    if (totalCsv === 0 && sumMonths > 0) {
      totalCsv = sumMonths;
    }

    const catalogItem = catalogMap.get(kode);
    const renjaKey = `${year}__${kode}`;
    const renjaRec = renjaBucket[renjaKey];
    const paguRenjaCurrent = Number(renjaRec?.pagu ?? 0);

    const statusMessages: string[] = [];
    let status: AngkasImportMatchStatus = 'matched';

    if (!catalogItem) {
      status = 'not_found';
      statusMessages.push(
        `Kode Sub Kegiatan "${kode}" tidak ditemukan pada struktur Renstra SKPD.`
      );
    } else {
      if (sumMonths !== totalCsv) {
        status = 'sum_mismatch';
        statusMessages.push(
          `Akumulasi Jan-Des (Rp ${sumMonths.toLocaleString('id-ID')}) berbeda dengan kolom Total CSV (Rp ${totalCsv.toLocaleString('id-ID')}).`
        );
      }
      if (paguRenjaCurrent <= 0) {
        if (status === 'matched') status = 'pagu_zero_in_renja';
        statusMessages.push(
          `Sub kegiatan belum aktif di Renja ${tahapan} ${year} (Pagu Renja saat ini Rp 0, sedangkan Angkas Rp ${sumMonths.toLocaleString('id-ID')}).`
        );
      } else if (paguRenjaCurrent !== sumMonths) {
        if (status === 'matched') status = 'pagu_mismatch';
        const diff = sumMonths - paguRenjaCurrent;
        statusMessages.push(
          `Total Angkas (Rp ${sumMonths.toLocaleString('id-ID')}) tidak sama dengan Pagu Renja ${tahapan} saat ini (Rp ${paguRenjaCurrent.toLocaleString('id-ID')}, selisih ${diff > 0 ? '+' : ''}Rp ${diff.toLocaleString('id-ID')}).`
        );
      }
    }

    results.push({
      rowNumber: idx + 1,
      kode,
      namaCsv,
      namaRenstra: catalogItem?.nama,
      totalCsv,
      months,
      sumMonths,
      paguRenjaCurrent,
      paguRenstraProjection: catalogItem?.paguRenstra ?? 0,
      status,
      statusMessages,
      existsInCatalog: Boolean(catalogItem),
    });
  }

  return results;
}

/**
 * Ekstraktor ringan file .xlsx berbasis Web API (DecompressionStream + DOMParser)
 * tanpa memerlukan library eksternal, mengubah lembar pertama .xlsx menjadi teks CSV.
 */
export async function extractCsvFromXlsxFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Cari End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= 0; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('File bukan arsip XLSX (ZIP) yang valid.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  const entries = new Map<
    string,
    { compression: number; compressedSize: number; localHeaderOffset: number }
  >();

  let ptr = cdOffset;
  const decoder = new TextDecoder('utf-8');
  for (let e = 0; e < totalEntries; e++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const compression = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const fileNameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);
    const fileName = decoder.decode(
      bytes.subarray(ptr + 46, ptr + 46 + fileNameLen)
    );
    entries.set(fileName, {
      compression,
      compressedSize,
      localHeaderOffset,
    });
    ptr += 46 + fileNameLen + extraLen + commentLen;
  }

  async function readEntryText(name: string): Promise<string | null> {
    const info = entries.get(name);
    if (!info) return null;
    const lh = info.localHeaderOffset;
    if (view.getUint32(lh, true) !== 0x04034b50) return null;
    const fnLen = view.getUint16(lh + 26, true);
    const exLen = view.getUint16(lh + 28, true);
    const dataStart = lh + 30 + fnLen + exLen;
    const slice = bytes.subarray(dataStart, dataStart + info.compressedSize);

    if (info.compression === 0) {
      return decoder.decode(slice);
    }
    if (info.compression === 8 && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      void writer.write(slice);
      void writer.close();
      const resp = new Response(ds.readable);
      const ab = await resp.arrayBuffer();
      return decoder.decode(ab);
    }
    throw new Error('Metode kompresi XLSX tidak didukung di browser ini.');
  }

  const sharedStringsXml = await readEntryText('xl/sharedStrings.xml');
  const sharedStrings: string[] = [];
  const parser = new DOMParser();

  if (sharedStringsXml) {
    const doc = parser.parseFromString(sharedStringsXml, 'application/xml');
    const siNodes = Array.from(doc.getElementsByTagName('si'));
    for (const si of siNodes) {
      const tNodes = Array.from(si.getElementsByTagName('t'));
      sharedStrings.push(tNodes.map((t) => t.textContent || '').join(''));
    }
  }

  const sheetXml =
    (await readEntryText('xl/worksheets/sheet1.xml')) ||
    Array.from(entries.keys()).find((k) => k.startsWith('xl/worksheets/sheet'));

  const resolvedSheetXml =
    typeof sheetXml === 'string' && sheetXml.startsWith('xl/')
      ? await readEntryText(sheetXml)
      : sheetXml;

  if (!resolvedSheetXml) {
    throw new Error('Worksheet pertama tidak ditemukan di dalam file XLSX.');
  }

  const sheetDoc = parser.parseFromString(resolvedSheetXml, 'application/xml');
  const rowNodes = Array.from(sheetDoc.getElementsByTagName('row'));

  function colLettersToIndex(cellRef: string): number {
    const match = cellRef.match(/^[A-Z]+/i);
    if (!match) return 0;
    const letters = match[0].toUpperCase();
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return idx - 1;
  }

  const csvRows: string[] = [];
  for (const row of rowNodes) {
    const cNodes = Array.from(row.getElementsByTagName('c'));
    const rowValues: string[] = [];
    for (const c of cNodes) {
      const ref = c.getAttribute('r') || '';
      const colIdx = colLettersToIndex(ref);
      const type = c.getAttribute('t');
      const vNode = c.getElementsByTagName('v')[0];
      const isNode = c.getElementsByTagName('is')[0];
      let val = '';
      if (type === 's' && vNode) {
        const sIdx = Number(vNode.textContent || 0);
        val = sharedStrings[sIdx] ?? '';
      } else if (type === 'inlineStr' && isNode) {
        val = isNode.textContent || '';
      } else if (vNode) {
        val = vNode.textContent || '';
      }
      while (rowValues.length <= colIdx) {
        rowValues.push('');
      }
      const escaped =
        val.includes(',') ||
        val.includes('"') ||
        val.includes('\n') ||
        val.includes('\r')
          ? `"${val.replace(/"/g, '""')}"`
          : val;
      rowValues[colIdx] = escaped;
    }
    if (rowValues.some((v) => v.trim() !== '')) {
      csvRows.push(rowValues.join(','));
    }
  }

  return csvRows.join('\n');
}
