/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MasterBidang {
  id: string;
  kode: string;
  nama: string;
  singkatan: string;
  kepalaBidang: string;
  nipKepala: string;
  jumlahPegawai: number;
  deskripsi: string;
  subkegiatanKodes: string[];
}

export type StatusKepegawaianAsn = 'PNS' | 'P3K' | 'P3KPW';

export type TingkatJabatanPk =
  | 'kepala_opd'
  | 'eselon_iii'
  | 'eselon_iv'
  | 'fungsional_pelaksana';

export interface MasterWaliKota {
  nama: string;
  jabatan: string;
  kota: string;
  namaUnitKerja: string;
}

export interface MasterPegawai {
  id: string;
  nip: string;
  nama: string;
  jabatan: string;
  bidangId: string;
  bidangNama: string;
  peran: 'PPTK' | 'Pengampu Subkegiatan' | 'Perencana' | 'Kepala SKPD';
  statusKepegawaian?: StatusKepegawaianAsn; // PNS, P3K, P3KPW
  pangkatGolongan?: string; // Mis. 'Penata Muda (III/a)' untuk Kata Pengantar LKj
  tugasPokokFungsi?: string; // Default Tupoksi pegawai untuk BAB I LKj
  atasanNip?: string; // '__WALIKOTA__' atau NIP pegawai atasan langsung (Pihak Kedua PK/LKj)
  tingkatJabatanPk?: TingkatJabatanPk; // Menentukan format struktural & tabel anggaran pada Dokumen PK
  email: string;
  telepon: string;
  noWhatsapp?: string;
  passwordLogin?: string;
  status: 'Aktif' | 'Cuti' | 'Pensiun' | 'Tidak Aktif';
  subkegiatanKodes: string[];
}

export interface MasterSatuan {
  id: string;
  nama: string;
  kategori: 'Kuantitas' | 'Persentase' | 'Waktu' | 'Dokumen' | 'Layanan';
  deskripsi: string;
}

export interface MasterDataState {
  version: number;
  lastUpdated: string;
  waliKota?: MasterWaliKota;
  bidangList: MasterBidang[];
  pegawaiList: MasterPegawai[];
  satuanList: MasterSatuan[];
}
