/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  MasterBidang,
  MasterDataState,
  MasterPegawai,
  MasterSatuan,
  MasterWaliKota,
  TingkatJabatanPk,
} from '../types/master';
import { saveToDiskDatabase } from './diskStorage';

export const WALIKOTA_ATASAN_KEY = '__WALIKOTA__';

export const DEFAULT_WALI_KOTA: MasterWaliKota = {
  nama: 'H. ACHMAD AFZAN ARSLAN DJUNAID, S.E., M.M.',
  jabatan: 'Wali Kota Pekalongan',
  kota: 'Pekalongan',
  namaUnitKerja:
    'Badan Kepegawaian dan Pengembangan Sumber Daya Manusia Kota Pekalongan',
};

export const TINGKAT_JABATAN_PK_LABELS: Record<TingkatJabatanPk, string> = {
  kepala_opd: 'Kepala OPD (Struktural · Anggaran Program)',
  eselon_iii: 'Sekretaris / Kepala Bidang (Struktural · Anggaran Kegiatan)',
  eselon_iv: 'Kasubbag / Kasi (Struktural · Anggaran Sub Kegiatan)',
  fungsional_pelaksana: 'Fungsional / Pelaksana (Non-Struktural)',
};

export function inferTingkatJabatanPk(
  pegawai: Pick<MasterPegawai, 'tingkatJabatanPk' | 'peran' | 'jabatan'>
): TingkatJabatanPk {
  if (pegawai.tingkatJabatanPk) return pegawai.tingkatJabatanPk;
  const jab = (pegawai.jabatan || '').toLowerCase();
  if (
    pegawai.peran === 'Kepala SKPD' ||
    jab.includes('kepala badan') ||
    jab.includes('kepala bkpsdm') ||
    jab.includes('kepala dinas') ||
    jab.includes('kepala opd')
  ) {
    return 'kepala_opd';
  }
  if (
    jab.includes('sekretaris') ||
    jab.includes('kepala bidang') ||
    jab.includes('kabid')
  ) {
    return 'eselon_iii';
  }
  if (
    jab.includes('kasubbag') ||
    jab.includes('kepala sub') ||
    jab.includes('kasi ') ||
    jab.includes('kepala seksi')
  ) {
    return 'eselon_iv';
  }
  return 'fungsional_pelaksana';
}

export const INITIAL_BIDANG_DATA: MasterBidang[] = [
  {
    id: 'bid-01',
    kode: '01',
    nama: 'Sekretariat',
    singkatan: 'Sekretariat',
    kepalaBidang: 'Dra. Hj. Ratna Juwita, M.Si',
    nipKepala: '19760814 200003 2 002',
    jumlahPegawai: 18,
    deskripsi: 'Pengelolaan administrasi perkantoran, keuangan, kepegawaian internal, dan sarana prasarana.',
    subkegiatanKodes: [
      '5.03.01.2.02.01',
      '5.03.01.2.02.04',
      '5.03.01.2.06.01',
      '5.03.01.2.06.02',
      '5.03.01.2.06.04',
      '5.03.01.2.06.09',
      '5.03.01.2.08.01',
      '5.03.01.2.08.02',
      '5.03.01.2.08.04',
      '5.03.01.2.09.01',
      '5.03.01.2.09.06',
      '5.03.01.2.09.09',
    ],
  },
  {
    id: 'bid-02',
    kode: '02',
    nama: 'Bidang Pengadaan, Pemberhentian dan Informasi Kepegawaian',
    singkatan: 'PPIK',
    kepalaBidang: 'Bambang Kusuma, S.STP, M.AP',
    nipKepala: '19820315 200112 1 001',
    jumlahPegawai: 14,
    deskripsi: 'Pelaksanaan seleksi CASN, PPPK, pengelolaan SIMPEG terintegrasi, dan administrasi pemberhentian/pensiun.',
    subkegiatanKodes: [
      '05.03.02.2.01.01',
      '05.03.02.2.01.02',
      '05.03.02.2.01.03',
      '05.03.02.2.01.04',
      '05.03.02.2.04.01',
      '05.03.02.2.04.02',
    ],
  },
  {
    id: 'bid-03',
    kode: '03',
    nama: 'Bidang Mutasi dan Promosi ASN',
    singkatan: 'Mutasi & Promosi',
    kepalaBidang: 'Siti Nurhaliza, S.IP, M.Si',
    nipKepala: '19850720 200801 2 006',
    jumlahPegawai: 12,
    deskripsi: 'Pengelolaan kenaikan pangkat, mutasi antar-instansi, seleksi terbuka JPT, dan penempatan jabatan fungsional.',
    subkegiatanKodes: [
      '05.03.02.2.02.01',
      '05.03.02.2.02.02',
      '05.03.02.2.02.03',
      '05.03.02.2.03.01',
      '05.03.02.2.03.02',
    ],
  },
  {
    id: 'bid-04',
    kode: '04',
    nama: 'Bidang Pengembangan Kompetensi Aparatur',
    singkatan: 'Bangkom',
    kepalaBidang: 'Ir. Dedi Supriyadi, M.T',
    nipKepala: '19800110 200501 1 008',
    jumlahPegawai: 16,
    deskripsi: 'Penyelenggaraan pelatihan kepemimpinan, teknis, fungsional, dan pemenuhan standar 20 JP per tahun per ASN.',
    subkegiatanKodes: [
      '05.04.02.2.01.01',
      '05.04.02.2.01.02',
      '05.04.02.2.01.03',
      '05.04.02.2.02.01',
      '05.04.02.2.02.02',
      '05.04.02.2.03.01',
      '05.04.02.2.03.02',
      '05.04.02.2.04.01',
    ],
  },
];

export const INITIAL_PEGAWAI_DATA: MasterPegawai[] = [
  {
    id: 'peg-01',
    nip: '19740512 199803 1 004',
    nama: 'Dr. H. Hendra Sukmana, M.Si',
    jabatan: 'Kepala BKPSDM',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'Kepala SKPD',
    email: 'kaban.bkpsdm@pemda.go.id',
    telepon: '0812-3456-7890',
    status: 'Aktif',
    subkegiatanKodes: [],
  },
  {
    id: 'peg-02',
    nip: '19760814 200003 2 002',
    nama: 'Dra. Hj. Ratna Juwita, M.Si',
    jabatan: 'Sekretaris Badan',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'PPTK',
    email: 'sekretariat.bkpsdm@pemda.go.id',
    telepon: '0813-2233-4455',
    status: 'Aktif',
    subkegiatanKodes: ['5.03.01.2.02.01', '5.03.01.2.06.01', '5.03.01.2.09.01'],
  },
  {
    id: 'peg-03',
    nip: '19820315 200112 1 001',
    nama: 'Bambang Kusuma, S.STP, M.AP',
    jabatan: 'Kepala Bidang PPIK',
    bidangId: 'bid-02',
    bidangNama: 'Bidang Pengadaan, Pemberhentian dan Informasi Kepegawaian',
    peran: 'PPTK',
    email: 'ppik.bkpsdm@pemda.go.id',
    telepon: '0811-9876-5432',
    status: 'Aktif',
    subkegiatanKodes: ['05.03.02.2.01.01', '05.03.02.2.01.03', '05.03.02.2.04.01'],
  },
  {
    id: 'peg-04',
    nip: '19850720 200801 2 006',
    nama: 'Siti Nurhaliza, S.IP, M.Si',
    jabatan: 'Kepala Bidang Mutasi dan Promosi',
    bidangId: 'bid-03',
    bidangNama: 'Bidang Mutasi dan Promosi ASN',
    peran: 'PPTK',
    email: 'mutasi.bkpsdm@pemda.go.id',
    telepon: '0812-8899-0011',
    status: 'Aktif',
    subkegiatanKodes: ['05.03.02.2.02.01', '05.03.02.2.03.01'],
  },
  {
    id: 'peg-05',
    nip: '19800110 200501 1 008',
    nama: 'Ir. Dedi Supriyadi, M.T',
    jabatan: 'Kepala Bidang PKA',
    bidangId: 'bid-04',
    bidangNama: 'Bidang Pengembangan Kompetensi Aparatur',
    peran: 'PPTK',
    email: 'diklat.bkpsdm@pemda.go.id',
    telepon: '0813-7766-5544',
    status: 'Aktif',
    subkegiatanKodes: ['05.04.02.2.01.01', '05.04.02.2.02.01', '05.04.02.2.03.01'],
  },
  {
    id: 'peg-06',
    nip: '19881125 201101 1 003',
    nama: 'Fajar Nugraha, S.Kom',
    jabatan: 'Pranata Komputer Ahli Muda',
    bidangId: 'bid-02',
    bidangNama: 'Bidang Pengadaan, Pemberhentian dan Informasi Kepegawaian',
    peran: 'Pengampu Subkegiatan',
    email: 'fajar.simpeg@pemda.go.id',
    telepon: '0857-1122-3344',
    status: 'Aktif',
    subkegiatanKodes: ['05.03.02.2.04.01', '05.03.02.2.04.02'],
  },
  {
    id: 'peg-07',
    nip: '19900418 201402 2 005',
    nama: 'Anisa Rahmawati, S.E',
    jabatan: 'Perencana Ahli Pertama',
    bidangId: 'bid-01',
    bidangNama: 'Sekretariat',
    peran: 'Perencana',
    email: 'perencanaan.bkpsdm@pemda.go.id',
    telepon: '0821-4455-6677',
    status: 'Aktif',
    subkegiatanKodes: ['5.03.01.2.02.01'],
  },
  {
    id: 'peg-08',
    nip: '197111122024212001',
    nama: 'Risqiyah, S.Pd.I',
    jabatan: 'Analis Pengembangan Kompetensi Pertama',
    bidangId: 'bid-04',
    bidangNama: 'Bidang Pengembangan Kompetensi Aparatur',
    peran: 'PPTK',
    email: 'risqiahys@gmail.com',
    telepon: '6281575546903',
    noWhatsapp: '6281575546903',
    passwordLogin: '197111122024212001',
    status: 'Aktif',
    subkegiatanKodes: ['05.04.02.2.01.01', '05.04.02.2.02.01'],
  },
];

export const INITIAL_SATUAN_DATA: MasterSatuan[] = [
  { id: 'sat-01', nama: 'Persen (%)', kategori: 'Persentase', deskripsi: 'Ukuran capaian persentase indikator kinerja (0-100%).' },
  { id: 'sat-02', nama: 'Dokumen', kategori: 'Dokumen', deskripsi: 'Hasil kajian, laporan perencanaan, produk hukum, atau berkas resmi.' },
  { id: 'sat-03', nama: 'Orang', kategori: 'Kuantitas', deskripsi: 'Jumlah aparatur sipil negara atau penerima manfaat kegiatan.' },
  { id: 'sat-04', nama: 'Paket', kategori: 'Kuantitas', deskripsi: 'Satuan borongan pekerjaan fisik atau pengadaan sarana/prasarana.' },
  { id: 'sat-05', nama: 'Bulan', kategori: 'Waktu', deskripsi: 'Durasi pembiayaan operasional perkantoran atau layanan berkala.' },
  { id: 'sat-06', nama: 'Layanan', kategori: 'Layanan', deskripsi: 'Jumlah transaksi pelayanan publik atau kepegawaian yang diselesaikan.' },
  { id: 'sat-07', nama: 'Unit', kategori: 'Kuantitas', deskripsi: 'Jumlah perangkat komputer, kendaraan dinas, atau sarana fisik.' },
];

const MASTER_STORAGE_KEY = 'sim_renstra_master_data_v1';

export function loadMasterDataFromStorage(): MasterDataState {
  if (typeof window === 'undefined') {
    return {
      version: 1,
      lastUpdated: new Date().toISOString(),
      bidangList: INITIAL_BIDANG_DATA,
      pegawaiList: INITIAL_PEGAWAI_DATA,
      satuanList: INITIAL_SATUAN_DATA,
    };
  }

  try {
    const raw = localStorage.getItem(MASTER_STORAGE_KEY);
    if (!raw) {
      const initial: MasterDataState = {
        version: 1,
        lastUpdated: new Date().toISOString(),
        bidangList: INITIAL_BIDANG_DATA,
        pegawaiList: INITIAL_PEGAWAI_DATA,
        satuanList: INITIAL_SATUAN_DATA,
      };
      localStorage.setItem(MASTER_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error('Gagal membaca data master dari local storage', e);
    return {
      version: 1,
      lastUpdated: new Date().toISOString(),
      bidangList: INITIAL_BIDANG_DATA,
      pegawaiList: INITIAL_PEGAWAI_DATA,
      satuanList: INITIAL_SATUAN_DATA,
    };
  }
}

export function saveMasterDataToStorage(state: MasterDataState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MASTER_STORAGE_KEY, JSON.stringify(state));
    void saveToDiskDatabase({ masterState: state });
  } catch (e) {
    console.error('Gagal menyimpan data master ke local storage', e);
  }
}

export function getInitialMasterData(): MasterDataState {
  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    waliKota: { ...DEFAULT_WALI_KOTA },
    bidangList: JSON.parse(JSON.stringify(INITIAL_BIDANG_DATA)),
    pegawaiList: JSON.parse(JSON.stringify(INITIAL_PEGAWAI_DATA)),
    satuanList: JSON.parse(JSON.stringify(INITIAL_SATUAN_DATA)),
  };
}

export function resetMasterDataStorage(): MasterDataState {
  const initial = getInitialMasterData();
  saveMasterDataToStorage(initial);
  return initial;
}

/**
 * Mengembalikan daftar bidangId yang cocok dengan pilihan filter bidang.
 * Khusus jika filter "Sekretariat" dipilih, secara otomatis menyertakan
 * Subbag. Perencanaan/Evaluasi/Keuangan (Renval/Renvalkeu) dan Subbag. Umum & Kepegawaian (Umpeg).
 */
export function getEffectiveBidangIdsForFilter(
  selectedBidangId: string,
  bidangList: MasterBidang[]
): string[] {
  if (!selectedBidangId || selectedBidangId === 'all' || selectedBidangId === 'ALL') {
    return [];
  }
  const selected = bidangList.find((b) => b.id === selectedBidangId);
  if (!selected) return [selectedBidangId];

  const normSelected = `${selected.nama} ${selected.singkatan}`.toLowerCase();
  if (normSelected.includes('sekretariat')) {
    const subbagIds = bidangList
      .filter((b) => {
        if (b.id === selected.id) return false;
        const n = `${b.nama} ${b.singkatan}`.toLowerCase();
        return (
          n.includes('subbag') ||
          n.includes('renval') ||
          n.includes('umpeg') ||
          n.includes('umum dan kepegawaian') ||
          n.includes('perencanaan, evaluasi')
        );
      })
      .map((b) => b.id);
    return [selected.id, ...subbagIds];
  }

  return [selected.id];
}

export function matchesBidangFilter(
  itemBidangId: string,
  selectedBidangId: string,
  bidangList: MasterBidang[]
): boolean {
  if (!selectedBidangId || selectedBidangId === 'all' || selectedBidangId === 'ALL') {
    return true;
  }
  const allowedIds = getEffectiveBidangIdsForFilter(selectedBidangId, bidangList);
  return allowedIds.includes(itemBidangId);
}
