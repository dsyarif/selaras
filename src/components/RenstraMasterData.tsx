/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Users,
  Building2,
  Tag,
  Search,
  Plus,
  ExternalLink,
  Mail,
  Phone,
  X,
  FileSpreadsheet,
  Lock,
  MessageSquare,
  Trash2,
  AlertTriangle,
  Edit3,
  RotateCcw,
  Save,
  UserCheck,
  CheckSquare,
  Square,
  Download,
} from 'lucide-react';
import {
  MasterBidang,
  MasterDataState,
  MasterPegawai,
  MasterSatuan,
  MasterWaliKota,
  StatusKepegawaianAsn,
  TingkatJabatanPk,
} from '../types/master';
import {
  DEFAULT_WALI_KOTA,
  inferTingkatJabatanPk,
  INITIAL_BIDANG_DATA,
  INITIAL_PEGAWAI_DATA,
  INITIAL_SATUAN_DATA,
  matchesBidangFilter,
  TINGKAT_JABATAN_PK_LABELS,
  WALIKOTA_ATASAN_KEY,
} from '../utils/masterData';
import { ImportPegawaiModal } from './ImportPegawaiModal';
import { ModalPortal } from './ModalPortal';
import { SearchablePegawaiSelect } from './SearchablePegawaiSelect';
import { SortableTh } from './SortableTh';
import { useTableSort } from '../utils/tableSort';
import { downloadXlsxFile } from '../utils/xlsxGenerator';
import {
  buildMasterBidangExportSheets,
  buildMasterPegawaiExportSheets,
  buildMasterSatuanExportSheets,
} from '../utils/excelExportData';

const PEGAWAI_SORT_ACCESSORS = {
  nama: (p: MasterPegawai) => p.nama,
  jabatan: (p: MasterPegawai) => p.jabatan,
  bidang: (p: MasterPegawai) => p.bidangNama,
  kontak: (p: MasterPegawai) => p.noWhatsapp || p.telepon || p.email,
  statusAsn: (p: MasterPegawai) => p.statusKepegawaian || 'PNS',
  keaktifan: (p: MasterPegawai) => p.status,
};

const SATUAN_SORT_ACCESSORS = {
  nama: (s: MasterSatuan) => s.nama,
  kategori: (s: MasterSatuan) => s.kategori,
  deskripsi: (s: MasterSatuan) => s.deskripsi,
};

interface RenstraMasterDataProps {
  masterState: MasterDataState;
  onUpdateMasterState: (newState: MasterDataState) => void;
}

type MasterSubTab = 'pegawai' | 'bidang' | 'satuan';

export const RenstraMasterData: React.FC<RenstraMasterDataProps> = ({
  masterState,
  onUpdateMasterState,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<MasterSubTab>('pegawai');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [asnFilter, setAsnFilter] = useState<'all' | StatusKepegawaianAsn>('all');
  const [bidangFilter, setBidangFilter] = useState<string>('all');

  // Detail Modal States
  const [selectedPegawai, setSelectedPegawai] = useState<MasterPegawai | null>(null);
  const [selectedBidang, setSelectedBidang] = useState<MasterBidang | null>(null);

  // Add / Edit / Delete / Reset Modal States
  const [isPegawaiFormOpen, setIsPegawaiFormOpen] = useState<boolean>(false);
  const [editingPegawaiId, setEditingPegawaiId] = useState<string | null>(null);

  const [isBidangFormOpen, setIsBidangFormOpen] = useState<boolean>(false);
  const [editingBidangId, setEditingBidangId] = useState<string | null>(null);

  const [isSatuanFormOpen, setIsSatuanFormOpen] = useState<boolean>(false);
  const [editingSatuanId, setEditingSatuanId] = useState<string | null>(null);

  const [isImportPegawaiOpen, setIsImportPegawaiOpen] = useState<boolean>(false);
  const [deletingPegawai, setDeletingPegawai] = useState<MasterPegawai | null>(null);
  const [deletingBidang, setDeletingBidang] = useState<MasterBidang | null>(null);
  const [deletingSatuan, setDeletingSatuan] = useState<MasterSatuan | null>(null);
  const [isResetPegawaiModalOpen, setIsResetPegawaiModalOpen] = useState<boolean>(false);

  // Pegawai Form Fields (tanpa Peran)
  const [formNip, setFormNip] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formJabatan, setFormJabatan] = useState('');
  const [formBidangId, setFormBidangId] = useState(masterState.bidangList[0]?.id || '');
  const [formStatusKepegawaian, setFormStatusKepegawaian] =
    useState<StatusKepegawaianAsn>('PNS');
  const [formPangkatGolongan, setFormPangkatGolongan] = useState<string>('');
  const [formTingkatJabatanPk, setFormTingkatJabatanPk] =
    useState<TingkatJabatanPk>('fungsional_pelaksana');
  const [formAtasanNip, setFormAtasanNip] = useState<string>('');
  const [formStatus, setFormStatus] = useState<MasterPegawai['status']>('Aktif');
  const [formEmail, setFormEmail] = useState('');
  const [formNoWhatsapp, setFormNoWhatsapp] = useState('');
  const [formPasswordLogin, setFormPasswordLogin] = useState('');

  // Modal Edit Data Wali Kota (Atasan Langsung Kepala OPD)
  const [isWaliKotaModalOpen, setIsWaliKotaModalOpen] = useState<boolean>(false);
  const currentWaliKota: MasterWaliKota =
    masterState.waliKota || DEFAULT_WALI_KOTA;
  const [formWaliKotaNama, setFormWaliKotaNama] = useState(currentWaliKota.nama);
  const [formWaliKotaJabatan, setFormWaliKotaJabatan] = useState(
    currentWaliKota.jabatan
  );
  const [formWaliKotaKota, setFormWaliKotaKota] = useState(currentWaliKota.kota);
  const [formWaliKotaUnitKerja, setFormWaliKotaUnitKerja] = useState(
    currentWaliKota.namaUnitKerja
  );

  const openWaliKotaModal = () => {
    const wk = masterState.waliKota || DEFAULT_WALI_KOTA;
    setFormWaliKotaNama(wk.nama);
    setFormWaliKotaJabatan(wk.jabatan);
    setFormWaliKotaKota(wk.kota);
    setFormWaliKotaUnitKerja(wk.namaUnitKerja);
    setIsWaliKotaModalOpen(true);
  };

  const handleSaveWaliKota = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formWaliKotaNama.trim()) return;
    onUpdateMasterState({
      ...masterState,
      waliKota: {
        nama: formWaliKotaNama.trim(),
        jabatan: formWaliKotaJabatan.trim() || 'Wali Kota Pekalongan',
        kota: formWaliKotaKota.trim() || 'Pekalongan',
        namaUnitKerja:
          formWaliKotaUnitKerja.trim() || DEFAULT_WALI_KOTA.namaUnitKerja,
      },
      lastUpdated: new Date().toISOString(),
    });
    setIsWaliKotaModalOpen(false);
  };

  // Bidang Form Fields (Tarik Nama Kepala, NIP, dan Jumlah Pegawai dari Data Pegawai)
  const [formBidangKode, setFormBidangKode] = useState('');
  const [formBidangNama, setFormBidangNama] = useState('');
  const [formBidangSingkatan, setFormBidangSingkatan] = useState('');
  const [formKepalaPegawaiNip, setFormKepalaPegawaiNip] = useState('');
  const [formBidangKepala, setFormBidangKepala] = useState('');
  const [formBidangNip, setFormBidangNip] = useState('');
  const [formAssignedPegawaiIds, setFormAssignedPegawaiIds] = useState<string[]>([]);
  const [formPegawaiSearch, setFormPegawaiSearch] = useState('');
  const [formBidangDesc, setFormBidangDesc] = useState('');

  // Satuan Form Fields
  const [formSatuanNama, setFormSatuanNama] = useState('');
  const [formSatuanKategori, setFormSatuanKategori] =
    useState<MasterSatuan['kategori']>('Kuantitas');
  const [formSatuanDesc, setFormSatuanDesc] = useState('');

  // Helper: Hitung & ambil daftar pegawai berdasarkan bidangId
  const getPegawaiByBidang = (bidangId: string) =>
    masterState.pegawaiList.filter((p) => p.bidangId === bidangId);

  // Open Add Pegawai
  const openAddPegawaiModal = () => {
    setEditingPegawaiId(null);
    setFormNip('');
    setFormNama('');
    setFormJabatan('');
    setFormBidangId(masterState.bidangList[0]?.id || '');
    setFormStatusKepegawaian('PNS');
    setFormPangkatGolongan('');
    setFormTingkatJabatanPk('fungsional_pelaksana');
    setFormAtasanNip('');
    setFormStatus('Aktif');
    setFormEmail('');
    setFormNoWhatsapp('');
    setFormPasswordLogin('');
    setIsPegawaiFormOpen(true);
  };

  // Open Edit Pegawai
  const openEditPegawaiModal = (peg: MasterPegawai) => {
    setEditingPegawaiId(peg.id);
    setFormNip(peg.nip);
    setFormNama(peg.nama);
    setFormJabatan(peg.jabatan);
    setFormBidangId(peg.bidangId || masterState.bidangList[0]?.id || '');
    setFormStatusKepegawaian(peg.statusKepegawaian || 'PNS');
    setFormPangkatGolongan(peg.pangkatGolongan || '');
    const inferredTingkat = inferTingkatJabatanPk(peg);
    setFormTingkatJabatanPk(inferredTingkat);
    setFormAtasanNip(
      peg.atasanNip ||
        (inferredTingkat === 'kepala_opd' ? WALIKOTA_ATASAN_KEY : '')
    );
    setFormStatus(peg.status);
    setFormEmail(peg.email);
    setFormNoWhatsapp(peg.noWhatsapp || peg.telepon || '');
    setFormPasswordLogin(peg.passwordLogin || peg.nip);
    setIsPegawaiFormOpen(true);
  };

  // Save Pegawai (Add or Edit) + Sinkronisasi jumlahPegawai pada Bidang
  const handleSavePegawaiForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNama.trim() || !formNip.trim()) return;

    const matchedBidang = masterState.bidangList.find((b) => b.id === formBidangId);
    const cleanNip = formNip.trim();

    let nextPegawaiList: MasterPegawai[] = [];

    if (editingPegawaiId) {
      nextPegawaiList = masterState.pegawaiList.map((p) => {
        if (p.id !== editingPegawaiId) return p;
        return {
          ...p,
          nip: cleanNip,
          nama: formNama.trim(),
          jabatan: formJabatan.trim() || 'Staf / Fungsional',
          bidangId: formBidangId,
          bidangNama: matchedBidang?.nama || p.bidangNama || 'Sekretariat',
          statusKepegawaian: formStatusKepegawaian,
          pangkatGolongan: formPangkatGolongan.trim() || undefined,
          tingkatJabatanPk: formTingkatJabatanPk,
          atasanNip:
            formAtasanNip ||
            (formTingkatJabatanPk === 'kepala_opd'
              ? WALIKOTA_ATASAN_KEY
              : undefined),
          status: formStatus,
          email: formEmail.trim() || `${cleanNip.replace(/\s+/g, '')}@pemda.go.id`,
          telepon: formNoWhatsapp.trim() || p.telepon || '0812-0000-0000',
          noWhatsapp: formNoWhatsapp.trim(),
          passwordLogin: formPasswordLogin.trim() || cleanNip,
        };
      });

      if (selectedPegawai?.id === editingPegawaiId) {
        const updatedPeg = nextPegawaiList.find((p) => p.id === editingPegawaiId) || null;
        setSelectedPegawai(updatedPeg);
      }
    } else {
      const newPeg: MasterPegawai = {
        id: `peg-${Date.now()}`,
        nip: cleanNip,
        nama: formNama.trim(),
        jabatan: formJabatan.trim() || 'Staf / Fungsional',
        bidangId: formBidangId,
        bidangNama: matchedBidang?.nama || 'Sekretariat',
        peran:
          formTingkatJabatanPk === 'kepala_opd' ? 'Kepala SKPD' : 'PPTK',
        statusKepegawaian: formStatusKepegawaian,
        pangkatGolongan: formPangkatGolongan.trim() || undefined,
        tingkatJabatanPk: formTingkatJabatanPk,
        atasanNip:
          formAtasanNip ||
          (formTingkatJabatanPk === 'kepala_opd'
            ? WALIKOTA_ATASAN_KEY
            : undefined),
        status: formStatus,
        email: formEmail.trim() || `${cleanNip.replace(/\s+/g, '')}@pemda.go.id`,
        telepon: formNoWhatsapp.trim() || '0812-0000-0000',
        noWhatsapp: formNoWhatsapp.trim(),
        passwordLogin: formPasswordLogin.trim() || cleanNip,
        subkegiatanKodes: [],
      };

      nextPegawaiList = [newPeg, ...masterState.pegawaiList];
    }

    // Sinkronkan jumlahPegawai dan nama Kepala Bidang jika NIP sama
    const nextBidangList = masterState.bidangList.map((b) => {
      const count = nextPegawaiList.filter((p) => p.bidangId === b.id).length;
      const matchedKepala = nextPegawaiList.find((p) => p.nip === b.nipKepala);
      return {
        ...b,
        jumlahPegawai: count,
        kepalaBidang: matchedKepala ? matchedKepala.nama : b.kepalaBidang,
      };
    });

    onUpdateMasterState({
      ...masterState,
      pegawaiList: nextPegawaiList,
      bidangList: nextBidangList,
      lastUpdated: new Date().toISOString(),
    });

    setIsPegawaiFormOpen(false);
    setEditingPegawaiId(null);
  };

  // Delete Pegawai
  const handleConfirmDeletePegawai = () => {
    if (!deletingPegawai) return;
    const updatedList = masterState.pegawaiList.filter((p) => p.id !== deletingPegawai.id);
    const updatedBidangList = masterState.bidangList.map((b) => ({
      ...b,
      jumlahPegawai: updatedList.filter((p) => p.bidangId === b.id).length,
    }));

    onUpdateMasterState({
      ...masterState,
      pegawaiList: updatedList,
      bidangList: updatedBidangList,
      lastUpdated: new Date().toISOString(),
    });
    if (selectedPegawai?.id === deletingPegawai.id) {
      setSelectedPegawai(null);
    }
    setDeletingPegawai(null);
  };

  // Reset Data Pegawai (Default or Empty)
  const handleResetPegawaiToDefault = () => {
    onUpdateMasterState({
      ...masterState,
      pegawaiList: JSON.parse(JSON.stringify(INITIAL_PEGAWAI_DATA)),
      bidangList: JSON.parse(JSON.stringify(INITIAL_BIDANG_DATA)),
      satuanList: JSON.parse(JSON.stringify(INITIAL_SATUAN_DATA)),
      lastUpdated: new Date().toISOString(),
    });
    setIsResetPegawaiModalOpen(false);
    setSelectedPegawai(null);
  };

  const handleClearAllPegawai = () => {
    const resetBidangCounts = masterState.bidangList.map((b) => ({
      ...b,
      jumlahPegawai: 0,
    }));
    onUpdateMasterState({
      ...masterState,
      pegawaiList: [],
      bidangList: resetBidangCounts,
      lastUpdated: new Date().toISOString(),
    });
    setIsResetPegawaiModalOpen(false);
    setSelectedPegawai(null);
  };

  // Handler saat memilih Kepala Bidang dari dropdown Data Pegawai
  const handleSelectKepalaFromPegawai = (nipValue: string) => {
    setFormKepalaPegawaiNip(nipValue);
    if (!nipValue) {
      setFormBidangKepala('-');
      setFormBidangNip('-');
      return;
    }
    const foundPeg = masterState.pegawaiList.find((p) => p.nip === nipValue);
    if (foundPeg) {
      setFormBidangKepala(foundPeg.nama);
      setFormBidangNip(foundPeg.nip);
      // Otomatis masukkan Kepala Bidang ke daftar anggota bidang jika belum dicentang
      if (!formAssignedPegawaiIds.includes(foundPeg.id)) {
        setFormAssignedPegawaiIds((prev) => [...prev, foundPeg.id]);
      }
    }
  };

  // Toggle anggota pegawai di dalam form Bidang
  const handleTogglePegawaiInBidang = (pegId: string) => {
    setFormAssignedPegawaiIds((prev) =>
      prev.includes(pegId) ? prev.filter((id) => id !== pegId) : [...prev, pegId]
    );
  };

  // Open Add Bidang
  const openAddBidangModal = () => {
    setEditingBidangId(null);
    setFormBidangKode(`0${masterState.bidangList.length + 1}`);
    setFormBidangNama('');
    setFormBidangSingkatan('');
    const firstPeg = masterState.pegawaiList[0];
    setFormKepalaPegawaiNip(firstPeg ? firstPeg.nip : '');
    setFormBidangKepala(firstPeg ? firstPeg.nama : '-');
    setFormBidangNip(firstPeg ? firstPeg.nip : '-');
    setFormAssignedPegawaiIds(firstPeg ? [firstPeg.id] : []);
    setFormPegawaiSearch('');
    setFormBidangDesc('');
    setIsBidangFormOpen(true);
  };

  // Open Edit Bidang
  const openEditBidangModal = (bid: MasterBidang) => {
    setEditingBidangId(bid.id);
    setFormBidangKode(bid.kode);
    setFormBidangNama(bid.nama);
    setFormBidangSingkatan(bid.singkatan);

    // Cari pegawai yang cocok berdasarkan NIP atau Nama Kepala Bidang
    const matchedKepala = masterState.pegawaiList.find(
      (p) =>
        p.nip.replace(/\s+/g, '') === bid.nipKepala.replace(/\s+/g, '') ||
        p.nama.toLowerCase() === bid.kepalaBidang.toLowerCase()
    );

    if (matchedKepala) {
      setFormKepalaPegawaiNip(matchedKepala.nip);
      setFormBidangKepala(matchedKepala.nama);
      setFormBidangNip(matchedKepala.nip);
    } else {
      setFormKepalaPegawaiNip('');
      setFormBidangKepala(bid.kepalaBidang);
      setFormBidangNip(bid.nipKepala);
    }

    const currentMemberIds = masterState.pegawaiList
      .filter((p) => p.bidangId === bid.id)
      .map((p) => p.id);
    setFormAssignedPegawaiIds(currentMemberIds);
    setFormPegawaiSearch('');
    setFormBidangDesc(bid.deskripsi);
    setIsBidangFormOpen(true);
  };

  // Save Bidang (Add or Edit) - Tarik otomatis Nama Kepala, NIP Kepala, & Jumlah Pegawai dari Data Pegawai
  const handleSaveBidangForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formBidangNama.trim() || !formBidangKode.trim()) return;

    const cleanNamaBidang = formBidangNama.trim();
    const cleanSingkatan = formBidangSingkatan.trim() || cleanNamaBidang;
    const selectedKepalaPeg = masterState.pegawaiList.find(
      (p) => p.nip === formKepalaPegawaiNip
    );

    const finalKepalaNama = selectedKepalaPeg
      ? selectedKepalaPeg.nama
      : formBidangKepala.trim() || '-';
    const finalKepalaNip = selectedKepalaPeg
      ? selectedKepalaPeg.nip
      : formBidangNip.trim() || '-';

    if (editingBidangId) {
      const fallbackBidang =
        masterState.bidangList.find((b) => b.id !== editingBidangId) ||
        masterState.bidangList[0];

      // Perbarui penempatan pegawai sesuai daftar checklist yang ditarik dari Data Pegawai
      const updatedPegawaiList = masterState.pegawaiList.map((p) => {
        const isSelected = formAssignedPegawaiIds.includes(p.id);
        if (isSelected) {
          return {
            ...p,
            bidangId: editingBidangId,
            bidangNama: cleanNamaBidang,
          };
        }
        // Jika sebelumnya di bidang ini namun dilepas centangnya
        if (p.bidangId === editingBidangId && !isSelected && fallbackBidang) {
          return {
            ...p,
            bidangId: fallbackBidang.id,
            bidangNama: fallbackBidang.nama,
          };
        }
        return p;
      });

      const updatedBidangList = masterState.bidangList.map((b) => {
        const dynamicCount = updatedPegawaiList.filter((p) => p.bidangId === b.id).length;
        if (b.id !== editingBidangId) {
          return {
            ...b,
            jumlahPegawai: dynamicCount,
          };
        }
        return {
          ...b,
          kode: formBidangKode.trim(),
          nama: cleanNamaBidang,
          singkatan: cleanSingkatan,
          kepalaBidang: finalKepalaNama,
          nipKepala: finalKepalaNip,
          jumlahPegawai: dynamicCount,
          deskripsi: formBidangDesc.trim() || 'Unit kerja operasional SKPD.',
        };
      });

      onUpdateMasterState({
        ...masterState,
        bidangList: updatedBidangList,
        pegawaiList: updatedPegawaiList,
        lastUpdated: new Date().toISOString(),
      });

      if (selectedBidang?.id === editingBidangId) {
        const updatedBid = updatedBidangList.find((b) => b.id === editingBidangId) || null;
        setSelectedBidang(updatedBid);
      }
    } else {
      const newBidId = `bid-${Date.now()}`;

      const updatedPegawaiList = masterState.pegawaiList.map((p) => {
        if (formAssignedPegawaiIds.includes(p.id)) {
          return {
            ...p,
            bidangId: newBidId,
            bidangNama: cleanNamaBidang,
          };
        }
        return p;
      });

      const newBid: MasterBidang = {
        id: newBidId,
        kode: formBidangKode.trim(),
        nama: cleanNamaBidang,
        singkatan: cleanSingkatan,
        kepalaBidang: finalKepalaNama,
        nipKepala: finalKepalaNip,
        jumlahPegawai: updatedPegawaiList.filter((p) => p.bidangId === newBidId).length,
        deskripsi: formBidangDesc.trim() || 'Unit kerja operasional SKPD.',
        subkegiatanKodes: [],
      };

      const recalculatedExistingBidang = masterState.bidangList.map((b) => ({
        ...b,
        jumlahPegawai: updatedPegawaiList.filter((p) => p.bidangId === b.id).length,
      }));

      onUpdateMasterState({
        ...masterState,
        bidangList: [...recalculatedExistingBidang, newBid],
        pegawaiList: updatedPegawaiList,
        lastUpdated: new Date().toISOString(),
      });
    }

    setIsBidangFormOpen(false);
    setEditingBidangId(null);
  };

  // Delete Bidang
  const handleConfirmDeleteBidang = () => {
    if (!deletingBidang) return;
    const updatedBidangList = masterState.bidangList.filter((b) => b.id !== deletingBidang.id);
    onUpdateMasterState({
      ...masterState,
      bidangList: updatedBidangList,
      lastUpdated: new Date().toISOString(),
    });
    if (selectedBidang?.id === deletingBidang.id) {
      setSelectedBidang(null);
    }
    setDeletingBidang(null);
  };

  // Open Add Satuan
  const openAddSatuanModal = () => {
    setEditingSatuanId(null);
    setFormSatuanNama('');
    setFormSatuanKategori('Kuantitas');
    setFormSatuanDesc('');
    setIsSatuanFormOpen(true);
  };

  // Open Edit Satuan
  const openEditSatuanModal = (sat: MasterSatuan) => {
    setEditingSatuanId(sat.id);
    setFormSatuanNama(sat.nama);
    setFormSatuanKategori(sat.kategori);
    setFormSatuanDesc(sat.deskripsi);
    setIsSatuanFormOpen(true);
  };

  // Save Satuan (Add or Edit)
  const handleSaveSatuanForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSatuanNama.trim()) return;

    if (editingSatuanId) {
      const updatedSatuanList = masterState.satuanList.map((s) => {
        if (s.id !== editingSatuanId) return s;
        return {
          ...s,
          nama: formSatuanNama.trim(),
          kategori: formSatuanKategori,
          deskripsi: formSatuanDesc.trim() || 'Satuan ukuran indikator kinerja.',
        };
      });

      onUpdateMasterState({
        ...masterState,
        satuanList: updatedSatuanList,
        lastUpdated: new Date().toISOString(),
      });
    } else {
      const newSat: MasterSatuan = {
        id: `sat-${Date.now()}`,
        nama: formSatuanNama.trim(),
        kategori: formSatuanKategori,
        deskripsi: formSatuanDesc.trim() || 'Satuan ukuran indikator kinerja.',
      };

      onUpdateMasterState({
        ...masterState,
        satuanList: [...masterState.satuanList, newSat],
        lastUpdated: new Date().toISOString(),
      });
    }

    setIsSatuanFormOpen(false);
    setEditingSatuanId(null);
  };

  // Delete Satuan
  const handleConfirmDeleteSatuan = () => {
    if (!deletingSatuan) return;
    const updatedSatuanList = masterState.satuanList.filter((s) => s.id !== deletingSatuan.id);
    onUpdateMasterState({
      ...masterState,
      satuanList: updatedSatuanList,
      lastUpdated: new Date().toISOString(),
    });
    setDeletingSatuan(null);
  };

  // Import Pegawai Success
  const handleImportSuccess = (
    newPegawaiList: MasterPegawai[],
    updatedBidangList: MasterBidang[]
  ) => {
    const syncedBidang = updatedBidangList.map((b) => ({
      ...b,
      jumlahPegawai: newPegawaiList.filter((p) => p.bidangId === b.id).length,
    }));
    onUpdateMasterState({
      ...masterState,
      pegawaiList: newPegawaiList,
      bidangList: syncedBidang,
      lastUpdated: new Date().toISOString(),
    });
  };

  // Filtered Pegawai (tanpa filter peran)
  const filteredPegawai = masterState.pegawaiList.filter((peg) => {
    if (statusFilter !== 'all' && peg.status !== statusFilter) return false;
    if (
      asnFilter !== 'all' &&
      (peg.statusKepegawaian || 'PNS') !== asnFilter
    ) {
      return false;
    }
    if (!matchesBidangFilter(peg.bidangId, bidangFilter, masterState.bidangList)) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        peg.nama.toLowerCase().includes(q) ||
        peg.nip.toLowerCase().includes(q) ||
        peg.jabatan.toLowerCase().includes(q) ||
        peg.bidangNama.toLowerCase().includes(q) ||
        (peg.noWhatsapp && peg.noWhatsapp.includes(q))
      );
    }
    return true;
  });

  // Filtered Bidang
  const filteredBidang = masterState.bidangList.filter((bid) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        bid.nama.toLowerCase().includes(q) ||
        bid.kode.toLowerCase().includes(q) ||
        bid.kepalaBidang.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Filtered Pegawai untuk checklist di Modal Bidang
  const filteredModalPegawai = masterState.pegawaiList.filter((p) => {
    if (!formPegawaiSearch.trim()) return true;
    const q = formPegawaiSearch.toLowerCase();
    return (
      p.nama.toLowerCase().includes(q) ||
      p.nip.toLowerCase().includes(q) ||
      p.jabatan.toLowerCase().includes(q) ||
      p.bidangNama.toLowerCase().includes(q)
    );
  });

  const pegawaiSort = useTableSort(filteredPegawai, PEGAWAI_SORT_ACCESSORS);
  const satuanSort = useTableSort(masterState.satuanList, SATUAN_SORT_ACCESSORS);

  return (
    <div className="space-y-6 text-zinc-900 dark:text-zinc-100">
      {/* Top Navigation & Sub-Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-2.5 bg-stone-100 dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setActiveSubTab('pegawai');
              setSearchQuery('');
            }}
            className={`min-h-10 px-4 py-2 text-xs font-bold rounded-xl transition-all duration-150 active:scale-95 flex items-center gap-2 ${
              activeSubTab === 'pegawai'
                ? 'bg-amber-700 text-white shadow-xs'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-stone-200/70 dark:hover:bg-zinc-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Data Pegawai ({masterState.pegawaiList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSubTab('bidang');
              setSearchQuery('');
            }}
            className={`min-h-10 px-4 py-2 text-xs font-bold rounded-xl transition-all duration-150 active:scale-95 flex items-center gap-2 ${
              activeSubTab === 'bidang'
                ? 'bg-amber-700 text-white shadow-xs'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-stone-200/70 dark:hover:bg-zinc-800'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Struktur Bidang SKPD ({masterState.bidangList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSubTab('satuan');
              setSearchQuery('');
            }}
            className={`min-h-10 px-4 py-2 text-xs font-bold rounded-xl transition-all duration-150 active:scale-95 flex items-center gap-2 ${
              activeSubTab === 'satuan'
                ? 'bg-amber-700 text-white shadow-xs'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-stone-200/70 dark:hover:bg-zinc-800'
            }`}
          >
            <Tag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Satuan &amp; Referensi ({masterState.satuanList.length})</span>
          </button>
        </div>

        {/* Compact Action Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (activeSubTab === 'pegawai') {
                downloadXlsxFile(
                  'Master_Data_Pegawai.xlsx',
                  buildMasterPegawaiExportSheets(
                    masterState.pegawaiList,
                    masterState.bidangList
                  )
                );
              } else if (activeSubTab === 'bidang') {
                downloadXlsxFile(
                  'Master_Data_Bidang.xlsx',
                  buildMasterBidangExportSheets(masterState.bidangList)
                );
              } else {
                downloadXlsxFile(
                  'Master_Data_Satuan.xlsx',
                  buildMasterSatuanExportSheets(masterState.satuanList)
                );
              }
            }}
            title="Ekspor data tab aktif ke Excel (.xlsx)"
            className="h-8 px-2.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 hover:border-emerald-500/50 text-zinc-800 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-700 text-xs font-bold transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Ekspor Excel</span>
          </button>

          <button
            type="button"
            onClick={() => setIsResetPegawaiModalOpen(true)}
            title="Reset Data Pegawai & Master SKPD"
            className="h-8 px-2.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 hover:border-rose-500/50 text-zinc-700 dark:text-zinc-200 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-bold transition-colors flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>

          {activeSubTab === 'pegawai' && (
            <>
              <button
                type="button"
                onClick={() => setIsImportPegawaiOpen(true)}
                title="Impor Data Pegawai dari Excel (.xlsx) atau tempel"
                className="h-8 px-2.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 hover:border-amber-500/50 text-zinc-800 dark:text-zinc-200 text-xs font-bold hover:bg-stone-50 dark:hover:bg-zinc-700 transition-colors flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>Impor</span>
              </button>

              <button
                type="button"
                onClick={openAddPegawaiModal}
                title="Tambah Pegawai Baru"
                className="h-8 px-3 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold transition-colors flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </>
          )}

          {activeSubTab === 'bidang' && (
            <button
              type="button"
              onClick={openAddBidangModal}
              title="Tambah Bidang / Sub Bagian"
              className="h-8 px-3 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold transition-colors flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tambah</span>
            </button>
          )}

          {activeSubTab === 'satuan' && (
            <button
              type="button"
              onClick={openAddSatuanModal}
              title="Tambah Satuan Kinerja"
              className="h-8 px-3 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold transition-colors flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tambah</span>
            </button>
          )}
        </div>
      </div>

      {/* SUB-TAB 1: DATA PEGAWAI (TANPA PERAN) */}
      {activeSubTab === 'pegawai' && (
        <div className="space-y-4">
          {/* Data Kepala Daerah / Wali Kota (Atasan Langsung Kepala OPD untuk Dokumen PK) */}
          <div className="px-4 py-3 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/logo-kota-pekalongan.png"
                alt="Lambang Kota Pekalongan"
                className="w-9 h-9 object-contain shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Atasan Langsung Kepala OPD (Pihak Kedua PK Kepala OPD)
                </div>
                <div className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-zinc-100 truncate">
                  {currentWaliKota.nama} ·{' '}
                  <span className="font-semibold text-zinc-600 dark:text-zinc-400">
                    {currentWaliKota.jabatan}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                  Unit Kerja: {currentWaliKota.namaUnitKerja}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={openWaliKotaModal}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-stone-100 dark:bg-zinc-800 hover:bg-stone-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 inline-flex items-center gap-1.5 shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              <span>Ubah Data Wali Kota</span>
            </button>
          </div>

          {/* Filter & Search Bar */}
          <div className="p-3 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`min-h-8 px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  statusFilter === 'all'
                    ? 'bg-amber-700 text-white'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                }`}
              >
                Semua Pegawai ({masterState.pegawaiList.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('Aktif')}
                className={`min-h-8 px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  statusFilter === 'Aktif'
                    ? 'bg-amber-700 text-white'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                }`}
              >
                Aktif ({masterState.pegawaiList.filter((p) => p.status === 'Aktif').length})
              </button>

              <select
                aria-label="Filter Bidang Pegawai"
                value={bidangFilter}
                onChange={(e) => setBidangFilter(e.target.value)}
                className="min-h-8 px-2.5 py-1 text-xs font-semibold rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200"
              >
                <option value="all">Semua Bidang ({masterState.bidangList.length})</option>
                {masterState.bidangList.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.singkatan}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter Status Kepegawaian ASN"
                value={asnFilter}
                onChange={(e) =>
                  setAsnFilter(e.target.value as 'all' | StatusKepegawaianAsn)
                }
                className="min-h-8 px-2.5 py-1 text-xs font-semibold rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200"
              >
                <option value="all">Semua Status ASN</option>
                <option value="PNS">
                  PNS (
                  {
                    masterState.pegawaiList.filter(
                      (p) => (p.statusKepegawaian || 'PNS') === 'PNS'
                    ).length
                  }
                  )
                </option>
                <option value="P3K">
                  P3K (
                  {
                    masterState.pegawaiList.filter(
                      (p) => p.statusKepegawaian === 'P3K'
                    ).length
                  }
                  )
                </option>
                <option value="P3KPW">
                  P3KPW (
                  {
                    masterState.pegawaiList.filter(
                      (p) => p.statusKepegawaian === 'P3KPW'
                    ).length
                  }
                  )
                </option>
              </select>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                placeholder="Cari nama, NIP, WhatsApp, jabatan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:border-amber-500 min-h-9"
              />
            </div>
          </div>

          {/* Pegawai Table */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-xs">
            <div className="max-h-[68vh] overflow-y-auto overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
                  <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    <SortableTh label="Nama Pegawai & NIP" sortKey="nama" activeKey={pegawaiSort.sortKey} sortDir={pegawaiSort.sortDir} onSort={pegawaiSort.toggleSort} className="py-3 px-4 font-semibold" />
                    <SortableTh label="Jabatan Kedinasan" sortKey="jabatan" activeKey={pegawaiSort.sortKey} sortDir={pegawaiSort.sortDir} onSort={pegawaiSort.toggleSort} className="py-3 px-3 font-semibold" />
                    <SortableTh label="Unit Kerja / Bidang" sortKey="bidang" activeKey={pegawaiSort.sortKey} sortDir={pegawaiSort.sortDir} onSort={pegawaiSort.toggleSort} className="py-3 px-3 font-semibold" />
                    <SortableTh label="WhatsApp & Kontak" sortKey="kontak" activeKey={pegawaiSort.sortKey} sortDir={pegawaiSort.sortDir} onSort={pegawaiSort.toggleSort} className="py-3 px-3 font-semibold" />
                    <SortableTh label="Status ASN" sortKey="statusAsn" activeKey={pegawaiSort.sortKey} sortDir={pegawaiSort.sortDir} onSort={pegawaiSort.toggleSort} align="center" className="py-3 px-3 font-semibold text-center" />
                    <SortableTh label="Keaktifan" sortKey="keaktifan" activeKey={pegawaiSort.sortKey} sortDir={pegawaiSort.sortDir} onSort={pegawaiSort.toggleSort} align="center" className="py-3 px-3 font-semibold text-center" />
                    <th className="py-3 px-4 font-semibold text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                  {pegawaiSort.sortedRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-zinc-500 dark:text-zinc-400">
                        Tidak ada data pegawai yang sesuai pencarian.
                      </td>
                    </tr>
                  ) : (
                    pegawaiSort.sortedRows.map((peg) => (
                      <tr
                        key={peg.id}
                        className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition-colors"
                      >
                        <td className="py-3 px-4 align-top">
                          <div className="font-bold text-zinc-900 dark:text-zinc-100 text-xs">
                            {peg.nama}
                          </div>
                          <div className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                            NIP: {peg.nip}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top">
                          <div className="font-medium text-zinc-800 dark:text-zinc-200">
                            {peg.jabatan}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top text-zinc-800 dark:text-zinc-200">
                          {peg.bidangNama}
                        </td>

                        <td className="py-3 px-3 align-top text-zinc-700 dark:text-zinc-300 font-mono text-[11px]">
                          {peg.noWhatsapp ? (
                            <div className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                              <MessageSquare className="w-3 h-3" aria-hidden="true" />
                              <span>{peg.noWhatsapp}</span>
                            </div>
                          ) : (
                            <div>Tel: {peg.telepon}</div>
                          )}
                          <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                            {peg.email}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                              (peg.statusKepegawaian || 'PNS') === 'PNS'
                                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
                                : peg.statusKepegawaian === 'P3K'
                                ? 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/30'
                                : 'bg-purple-500/15 text-purple-800 dark:text-purple-300 border-purple-500/30'
                            }`}
                          >
                            {peg.statusKepegawaian || 'PNS'}
                          </span>
                        </td>

                        <td className="py-3 px-3 align-top text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                              peg.status === 'Aktif'
                                ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30'
                                : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-300 dark:border-zinc-700'
                            }`}
                          >
                            {peg.status}
                          </span>
                        </td>

                        <td className="py-3 px-4 align-top text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedPegawai(peg)}
                              className="min-h-8 px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-amber-700 hover:text-white text-xs font-semibold transition-colors active:scale-95 inline-flex items-center gap-1"
                            >
                              <span>Rincian</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditPegawaiModal(peg)}
                              title={`Edit Data Pegawai ${peg.nama}`}
                              className="min-h-8 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-700 hover:text-white text-xs font-semibold transition-colors active:scale-95 border border-amber-500/30 inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3 h-3" aria-hidden="true" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeletingPegawai(peg)}
                              title={`Hapus Data Pegawai ${peg.nama}`}
                              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold transition-colors active:scale-95 border border-rose-200 dark:border-rose-900/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: STRUKTUR BIDANG SKPD */}
      {activeSubTab === 'bidang' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredBidang.map((bid) => {
            const pegawaiDiBidang = getPegawaiByBidang(bid.id);
            const realCount = pegawaiDiBidang.length;

            return (
              <div
                key={bid.id}
                className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs flex flex-col justify-between hover:border-amber-500/40 transition-all duration-200"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                      Kode: {bid.kode} ({bid.singkatan})
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-stone-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                      <Users className="w-3 h-3 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                      <span>{realCount} Pegawai (Data Pegawai)</span>
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 mt-2">
                    {bid.nama}
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
                    {bid.deskripsi}
                  </p>

                  <div className="mt-4 p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs space-y-1">
                    <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400 text-[11px]">
                      <span>Kepala Bidang (Terhubung Data Pegawai):</span>
                      <UserCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    </div>
                    <div className="font-bold text-zinc-900 dark:text-zinc-100">
                      {bid.kepalaBidang}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                      NIP: {bid.nipKepala}
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">
                    {bid.subkegiatanKodes.length} Subkegiatan Diampu
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditBidangModal(bid)}
                      className="min-h-9 px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-zinc-800 hover:bg-amber-700 text-zinc-800 dark:text-zinc-200 hover:text-white text-xs font-semibold transition-all duration-150 active:scale-95 flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3" aria-hidden="true" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedBidang(bid)}
                      className="min-h-9 px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold shadow-xs transition-all duration-150 active:scale-95 flex items-center gap-1.5"
                    >
                      <span>Detail</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeletingBidang(bid)}
                      title={`Hapus Bidang ${bid.nama}`}
                      className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SUB-TAB 3: SATUAN & REFERENSI */}
      {activeSubTab === 'satuan' && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-xs">
          <div className="max-h-[68vh] overflow-y-auto overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 z-20 bg-stone-100 dark:bg-zinc-950 shadow-xs">
                <tr className="bg-stone-100 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[10px] font-mono uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  <SortableTh label="Nama Satuan Ukuran" sortKey="nama" activeKey={satuanSort.sortKey} sortDir={satuanSort.sortDir} onSort={satuanSort.toggleSort} className="py-3 px-4 font-semibold" />
                  <SortableTh label="Kategori Dimensi" sortKey="kategori" activeKey={satuanSort.sortKey} sortDir={satuanSort.sortDir} onSort={satuanSort.toggleSort} className="py-3 px-3 font-semibold" />
                  <SortableTh label="Keterangan & Penerapan Kinerja" sortKey="deskripsi" activeKey={satuanSort.sortKey} sortDir={satuanSort.sortDir} onSort={satuanSort.toggleSort} className="py-3 px-4 font-semibold" />
                  <th className="py-3 px-4 font-semibold text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                {satuanSort.sortedRows.map((sat) => (
                  <tr key={sat.id} className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10">
                    <td className="py-3 px-4 font-bold text-zinc-900 dark:text-zinc-100 font-mono">
                      {sat.nama}
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                        {sat.kategori}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300">
                      {sat.deskripsi}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditSatuanModal(sat)}
                          className="min-h-8 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-700 hover:text-white text-xs font-semibold transition-colors active:scale-95 border border-amber-500/30 inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingSatuan(sat)}
                          title={`Hapus Satuan ${sat.nama}`}
                          className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL DETAIL PEGAWAI */}
      {selectedPegawai && (
        <ModalPortal
          onClose={() => setSelectedPegawai(null)}
          maxWidthClass="max-w-lg"
          ariaLabelledBy="detail-pegawai-title"
        >
          <div className="px-5 py-4 bg-zinc-900 text-white flex items-center justify-between border-b border-zinc-800 shrink-0">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <h3 id="detail-pegawai-title" className="font-bold text-sm">
                Profil Data Pegawai
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPegawai(null)}
              className="text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
            <div>
              <span className="text-zinc-500 dark:text-zinc-400 font-mono">
                Nama Lengkap &amp; Gelar
              </span>
              <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
                {selectedPegawai.nama}
              </div>
              <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                NIP: {selectedPegawai.nip}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <div>
                <span className="text-zinc-500 dark:text-zinc-400">Jabatan Kedinasan:</span>
                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {selectedPegawai.jabatan}
                </div>
              </div>
              <div>
                <span className="text-zinc-500 dark:text-zinc-400">Status Kepegawaian ASN:</span>
                <div className="font-bold text-amber-700 dark:text-amber-400">
                  {selectedPegawai.statusKepegawaian || 'PNS'} · {selectedPegawai.status}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <span className="text-zinc-500 dark:text-zinc-400">Unit Kerja / Bidang:</span>
              <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                {selectedPegawai.bidangNama}
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5">
              {selectedPegawai.noWhatsapp && (
                <div className="flex items-center gap-2 text-zinc-800 dark:text-zinc-200">
                  <MessageSquare
                    className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span className="font-mono font-semibold">
                    WhatsApp: {selectedPegawai.noWhatsapp}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <Mail className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                <span>Email: {selectedPegawai.email}</span>
              </div>
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <Phone className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                <span>Telepon: {selectedPegawai.telepon}</span>
              </div>
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300 pt-1">
                <Lock className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                <span className="font-mono text-[11px]">
                  Status Password: {selectedPegawai.passwordLogin ? 'Aktif (Tersimpan)' : 'Default NIP'}
                </span>
              </div>
            </div>
          </div>

          <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDeletingPegawai(selectedPegawai)}
              className="px-3 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hapus</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openEditPegawaiModal(selectedPegawai)}
                className="px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold text-xs flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit Pegawai</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedPegawai(null)}
                className="px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 font-semibold text-xs text-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-700"
              >
                Tutup
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* MODAL DETAIL BIDANG */}
      {selectedBidang && (
        <ModalPortal
          onClose={() => setSelectedBidang(null)}
          maxWidthClass="max-w-lg"
          ariaLabelledBy="detail-bidang-title"
        >
          <div className="px-5 py-4 bg-zinc-900 text-white flex items-center justify-between border-b border-zinc-800 shrink-0">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <h3 id="detail-bidang-title" className="font-bold text-sm">
                Rincian Bidang Kerja SKPD
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedBidang(null)}
              className="text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
            <div>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300">
                Bidang {selectedBidang.kode} ({selectedBidang.singkatan})
              </span>
              <div className="text-base font-bold text-zinc-900 dark:text-zinc-100 mt-1">
                {selectedBidang.nama}
              </div>
              <p className="text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
                {selectedBidang.deskripsi}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1">
              <span className="text-zinc-500 dark:text-zinc-400 font-mono text-[11px]">
                Kepala Bidang (Data Pegawai):
              </span>
              <div className="font-bold text-zinc-900 dark:text-zinc-100">
                {selectedBidang.kepalaBidang}
              </div>
              <div className="text-zinc-600 dark:text-zinc-400 font-mono">
                NIP: {selectedBidang.nipKepala}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-zinc-800 dark:text-zinc-200">
                  Daftar Pegawai di Bidang Ini ({getPegawaiByBidang(selectedBidang.id).length} Orang):
                </span>
              </div>
              <div className="max-h-40 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800 bg-stone-50/50 dark:bg-zinc-950/50">
                {getPegawaiByBidang(selectedBidang.id).length === 0 ? (
                  <div className="p-3 text-zinc-500 italic">
                    Belum ada pegawai yang ditempatkan pada bidang ini.
                  </div>
                ) : (
                  getPegawaiByBidang(selectedBidang.id).map((p) => (
                    <div key={p.id} className="px-3 py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-zinc-900 dark:text-zinc-100">
                          {p.nama}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                          NIP: {p.nip} · {p.jabatan}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        {p.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <span className="font-bold text-zinc-800 dark:text-zinc-200">
                Kode Subkegiatan yang Diampu ({selectedBidang.subkegiatanKodes.length}):
              </span>
              <div className="flex flex-wrap gap-1 mt-1.5 max-h-32 overflow-y-auto">
                {selectedBidang.subkegiatanKodes.length === 0 ? (
                  <span className="text-zinc-500 italic">Belum ada subkegiatan terhubung.</span>
                ) : (
                  selectedBidang.subkegiatanKodes.map((k) => (
                    <span
                      key={k}
                      className="px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700"
                    >
                      {k}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openEditBidangModal(selectedBidang)}
              className="px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold text-xs flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit Bidang</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedBidang(null)}
              className="px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 font-semibold text-xs text-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-700"
            >
              Tutup
            </button>
          </div>
        </ModalPortal>
      )}

      {/* FORM MODAL: TAMBAH / EDIT PEGAWAI (TANPA FIELD PERAN) */}
      {isPegawaiFormOpen && (
        <ModalPortal
          onClose={() => setIsPegawaiFormOpen(false)}
          maxWidthClass="max-w-lg"
          ariaLabelledBy="form-pegawai-title"
        >
          <div className="px-5 py-4 bg-zinc-900 text-white flex items-center justify-between border-b border-zinc-800 shrink-0">
            <h3 id="form-pegawai-title" className="font-bold text-sm">
              {editingPegawaiId ? 'Edit Data Pegawai' : 'Tambah Data Pegawai'}
            </h3>
            <button
              type="button"
              onClick={() => setIsPegawaiFormOpen(false)}
              className="text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form
            id="pegawai-master-form"
            onSubmit={handleSavePegawaiForm}
            className="flex-1 overflow-y-auto p-5 space-y-3 text-xs"
          >
            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Nomor Induk Pegawai (NIP) *
              </label>
              <input
                type="text"
                required
                placeholder="19800101 200501 1 001"
                value={formNip}
                onChange={(e) => setFormNip(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Nama Lengkap &amp; Gelar *
              </label>
              <input
                type="text"
                required
                placeholder="Nama Pegawai, S.STP, M.Si"
                value={formNama}
                onChange={(e) => setFormNama(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Nomor WhatsApp
                </label>
                <input
                  type="text"
                  placeholder="6281234567890"
                  value={formNoWhatsapp}
                  onChange={(e) => setFormNoWhatsapp(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  placeholder="pegawai@pemda.go.id"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Jabatan Kedinasan
              </label>
              <input
                type="text"
                placeholder="Analis Pengembangan Kompetensi / Fungsional"
                value={formJabatan}
                onChange={(e) => setFormJabatan(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Bidang / Unit Kerja
                </label>
                <select
                  value={formBidangId}
                  onChange={(e) => setFormBidangId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                >
                  {masterState.bidangList.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.nama} ({b.singkatan})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Status Kepegawaian ASN
                </label>
                <select
                  value={formStatusKepegawaian}
                  onChange={(e) =>
                    setFormStatusKepegawaian(
                      e.target.value as StatusKepegawaianAsn
                    )
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-semibold"
                >
                  <option value="PNS">PNS</option>
                  <option value="P3K">P3K</option>
                  <option value="P3KPW">P3KPW</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Status Keaktifan
                </label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as MasterPegawai['status'])}
                  className="w-full px-2.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Tidak Aktif">Tidak Aktif</option>
                  <option value="Cuti">Cuti</option>
                  <option value="Pensiun">Pensiun</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Tingkat Jabatan (Dokumen PK)
                </label>
                <select
                  value={formTingkatJabatanPk}
                  onChange={(e) => {
                    const nextTier = e.target.value as TingkatJabatanPk;
                    setFormTingkatJabatanPk(nextTier);
                    if (nextTier === 'kepala_opd') {
                      setFormAtasanNip(WALIKOTA_ATASAN_KEY);
                    }
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                >
                  {(
                    Object.keys(TINGKAT_JABATAN_PK_LABELS) as TingkatJabatanPk[]
                  ).map((key) => (
                    <option key={key} value={key}>
                      {TINGKAT_JABATAN_PK_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Atasan Langsung (Pihak Kedua PK)
                </label>
                <SearchablePegawaiSelect
                  pegawaiList={[...masterState.pegawaiList]
                    .filter((p) => p.id !== editingPegawaiId)
                    .sort((a, b) => a.nama.localeCompare(b.nama, 'id'))}
                  value={formAtasanNip}
                  onChange={setFormAtasanNip}
                  valueKey="nip"
                  extraOptions={[
                    {
                      value: '',
                      label: 'Otomatis (Berdasarkan Struktur Bidang)',
                    },
                    {
                      value: WALIKOTA_ATASAN_KEY,
                      label: `${currentWaliKota.jabatan} (${currentWaliKota.nama})`,
                      sublabel: 'Atasan Langsung Kepala OPD',
                    },
                  ]}
                  placeholder="Otomatis (Berdasarkan Struktur Bidang)"
                  searchPlaceholder="Cari atasan langsung..."
                  ariaLabel="Pilih Atasan Langsung"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Pangkat / Golongan (Untuk Dokumen LKj)
              </label>
              <input
                type="text"
                placeholder="Contoh: Penata Muda (III/a) atau Pembina Tk. I (IV/b)"
                value={formPangkatGolongan}
                onChange={(e) => setFormPangkatGolongan(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Password Login (Opsional, Default = NIP)
              </label>
              <input
                type="text"
                placeholder="Ketik password atau kosongkan untuk samakan dengan NIP"
                value={formPasswordLogin}
                onChange={(e) => setFormPasswordLogin(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 font-mono"
              />
            </div>
          </form>

          <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setIsPegawaiFormOpen(false)}
              className="px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700"
            >
              Batal
            </button>
            <button
              type="submit"
              form="pegawai-master-form"
              className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{editingPegawaiId ? 'Simpan Perubahan' : 'Simpan Pegawai'}</span>
            </button>
          </div>
        </ModalPortal>
      )}

      {/* FORM MODAL: EDIT DATA WALI KOTA (ATASAN LANGSUNG KEPALA OPD) */}
      {isWaliKotaModalOpen && (
        <ModalPortal
          onClose={() => setIsWaliKotaModalOpen(false)}
          maxWidthClass="max-w-lg"
          ariaLabelledBy="form-walikota-title"
        >
          <div className="px-5 py-4 bg-zinc-900 text-white flex items-center justify-between border-b border-zinc-800 shrink-0">
            <h2 id="form-walikota-title" className="text-sm font-bold">
              Data Wali Kota &amp; Identitas SKPD (Dokumen PK)
            </h2>
            <button
              type="button"
              onClick={() => setIsWaliKotaModalOpen(false)}
              aria-label="Tutup modal Wali Kota"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <form
            id="walikota-master-form"
            onSubmit={handleSaveWaliKota}
            className="p-5 space-y-3.5 text-xs"
          >
            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Nama Wali Kota
              </label>
              <input
                type="text"
                required
                value={formWaliKotaNama}
                onChange={(e) => setFormWaliKotaNama(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-semibold"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Jabatan Kepala Daerah
                </label>
                <input
                  type="text"
                  required
                  value={formWaliKotaJabatan}
                  onChange={(e) => setFormWaliKotaJabatan(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Kota Penandatanganan
                </label>
                <input
                  type="text"
                  required
                  value={formWaliKotaKota}
                  onChange={(e) => setFormWaliKotaKota(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Nama Unit Kerja (Kop Lampiran PK)
              </label>
              <input
                type="text"
                required
                value={formWaliKotaUnitKerja}
                onChange={(e) => setFormWaliKotaUnitKerja(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </form>
          <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 text-xs">
            <button
              type="button"
              onClick={() => setIsWaliKotaModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              form="walikota-master-form"
              className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold"
            >
              Simpan Data Wali Kota
            </button>
          </div>
        </ModalPortal>
      )}

      {/* FORM MODAL: TAMBAH / EDIT BIDANG (TARIK OTOMATIS DARI DATA PEGAWAI) */}
      {isBidangFormOpen && (
        <ModalPortal
          onClose={() => setIsBidangFormOpen(false)}
          maxWidthClass="max-w-xl"
          ariaLabelledBy="form-bidang-title"
        >
          <div className="px-5 py-4 bg-zinc-900 text-white flex items-center justify-between border-b border-zinc-800 shrink-0">
            <div>
              <h3 id="form-bidang-title" className="font-bold text-sm">
                {editingBidangId ? 'Edit Struktur Bidang SKPD' : 'Tambah Struktur Bidang SKPD'}
              </h3>
              <p className="text-[11px] text-zinc-400">
                Data Kepala Bidang, NIP, dan Jumlah Pegawai ditarik langsung dari Data Pegawai
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsBidangFormOpen(false)}
              className="text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form
            id="bidang-master-form"
            onSubmit={handleSaveBidangForm}
            className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Kode Bidang *
                </label>
                <input
                  type="text"
                  required
                  placeholder="05"
                  value={formBidangKode}
                  onChange={(e) => setFormBidangKode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Singkatan Bidang
                </label>
                <input
                  type="text"
                  placeholder="Bid. Bangkom"
                  value={formBidangSingkatan}
                  onChange={(e) => setFormBidangSingkatan(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                  Jumlah Pegawai (Otomatis)
                </label>
                <div className="w-full px-3 py-2 rounded-lg border border-amber-500/40 bg-amber-50/40 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 font-mono font-bold flex items-center justify-between">
                  <span>{formAssignedPegawaiIds.length} Pegawai</span>
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Nama Bidang Lengkap *
              </label>
              <input
                type="text"
                required
                placeholder="Bidang Pengembangan Kompetensi Aparatur..."
                value={formBidangNama}
                onChange={(e) => setFormBidangNama(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
              />
            </div>

            {/* Tarik Nama & NIP Kepala Bidang dari Data Pegawai */}
            <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <label className="font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>Pilih Kepala Bidang (Tarik dari Data Pegawai)</span>
                </label>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300">
                  Otomatis Isi Nama &amp; NIP
                </span>
              </div>

              <SearchablePegawaiSelect
                pegawaiList={[...masterState.pegawaiList].sort((a, b) =>
                  a.nama.localeCompare(b.nama, 'id')
                )}
                value={formKepalaPegawaiNip}
                onChange={handleSelectKepalaFromPegawai}
                valueKey="nip"
                extraOptions={[
                  {
                    value: '',
                    label: '-- Pilih Pegawai sebagai Kepala Bidang --',
                  },
                ]}
                placeholder="-- Pilih Pegawai sebagai Kepala Bidang --"
                searchPlaceholder="Cari nama, NIP, atau jabatan..."
                ariaLabel="Pilih Kepala Bidang dari Data Pegawai"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                    Nama Kepala Bidang (Terpilih)
                  </span>
                  <input
                    type="text"
                    readOnly
                    value={formBidangKepala}
                    className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 font-semibold cursor-not-allowed"
                  />
                </div>
                <div>
                  <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                    NIP Kepala Bidang (Terpilih)
                  </span>
                  <input
                    type="text"
                    readOnly
                    value={formBidangNip}
                    className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 font-mono cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            {/* Tarik Anggota & Jumlah Pegawai dari Data Pegawai */}
            <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-zinc-900 dark:text-zinc-100">
                    Tarik Anggota Pegawai Bidang ({formAssignedPegawaiIds.length} Terpilih)
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Centang pegawai dari Data Pegawai untuk ditempatkan pada bidang ini. Jumlah pegawai dihitung otomatis.
                  </p>
                </div>
              </div>

              <div className="relative">
                <Search
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  placeholder="Cari nama atau NIP pegawai..."
                  value={formPegawaiSearch}
                  onChange={(e) => setFormPegawaiSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="max-h-44 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                {filteredModalPegawai.length === 0 ? (
                  <div className="p-3 text-center text-zinc-500">
                    Tidak ada pegawai ditemukan.
                  </div>
                ) : (
                  filteredModalPegawai.map((peg) => {
                    const isChecked = formAssignedPegawaiIds.includes(peg.id);
                    return (
                      <button
                        key={peg.id}
                        type="button"
                        onClick={() => handleTogglePegawaiInBidang(peg.id)}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                          isChecked
                            ? 'bg-amber-50/70 dark:bg-amber-950/25'
                            : 'hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-zinc-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-zinc-900 dark:text-zinc-100 truncate">
                              {peg.nama}
                            </div>
                            <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                              NIP: {peg.nip} · {peg.jabatan}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 shrink-0">
                          {peg.bidangNama}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Deskripsi Tupoksi Bidang
              </label>
              <textarea
                rows={2}
                placeholder="Uraian tugas pokok dan fungsi bidang..."
                value={formBidangDesc}
                onChange={(e) => setFormBidangDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </form>

          <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setIsBidangFormOpen(false)}
              className="px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700"
            >
              Batal
            </button>
            <button
              type="submit"
              form="bidang-master-form"
              className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{editingBidangId ? 'Simpan Perubahan' : 'Simpan Bidang'}</span>
            </button>
          </div>
        </ModalPortal>
      )}

      {/* FORM MODAL: TAMBAH / EDIT SATUAN */}
      {isSatuanFormOpen && (
        <ModalPortal
          onClose={() => setIsSatuanFormOpen(false)}
          maxWidthClass="max-w-md"
          ariaLabelledBy="form-satuan-title"
        >
          <div className="px-5 py-4 bg-zinc-900 text-white flex items-center justify-between border-b border-zinc-800 shrink-0">
            <h3 id="form-satuan-title" className="font-bold text-sm">
              {editingSatuanId ? 'Edit Satuan & Referensi' : 'Tambah Satuan & Referensi'}
            </h3>
            <button
              type="button"
              onClick={() => setIsSatuanFormOpen(false)}
              className="text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form
            id="satuan-master-form"
            onSubmit={handleSaveSatuanForm}
            className="flex-1 overflow-y-auto p-5 space-y-3 text-xs"
          >
            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Nama Satuan Ukuran *
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Dokumen, Orang, Persen (%), Laporan"
                value={formSatuanNama}
                onChange={(e) => setFormSatuanNama(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Kategori Dimensi
              </label>
              <select
                value={formSatuanKategori}
                onChange={(e) =>
                  setFormSatuanKategori(e.target.value as MasterSatuan['kategori'])
                }
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
              >
                <option value="Kuantitas">Kuantitas</option>
                <option value="Persentase">Persentase</option>
                <option value="Dokumen">Dokumen</option>
                <option value="Waktu">Waktu</option>
                <option value="Layanan">Layanan</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                Keterangan &amp; Penerapan Kinerja
              </label>
              <textarea
                rows={3}
                placeholder="Penjelasan penggunaan satuan pada indikator kinerja..."
                value={formSatuanDesc}
                onChange={(e) => setFormSatuanDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </form>

          <div className="px-5 py-3.5 bg-stone-100 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setIsSatuanFormOpen(false)}
              className="px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700"
            >
              Batal
            </button>
            <button
              type="submit"
              form="satuan-master-form"
              className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{editingSatuanId ? 'Simpan Perubahan' : 'Simpan Satuan'}</span>
            </button>
          </div>
        </ModalPortal>
      )}

      {/* CONFIRM DELETE PEGAWAI MODAL */}
      {deletingPegawai && (
        <ModalPortal
          onClose={() => setDeletingPegawai(null)}
          maxWidthClass="max-w-md"
          ariaLabelledBy="confirm-delete-pegawai-title"
        >
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h3 id="confirm-delete-pegawai-title" className="font-bold text-base">
                Konfirmasi Hapus Pegawai
              </h3>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              Apakah Anda yakin ingin menghapus data pegawai{' '}
              <strong className="text-zinc-900 dark:text-zinc-100">{deletingPegawai.nama}</strong>{' '}
              (NIP: {deletingPegawai.nip})?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingPegawai(null)}
                className="px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeletePegawai}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ya, Hapus Data</span>
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* CONFIRM DELETE BIDANG MODAL */}
      {deletingBidang && (
        <ModalPortal
          onClose={() => setDeletingBidang(null)}
          maxWidthClass="max-w-md"
          ariaLabelledBy="confirm-delete-bidang-title"
        >
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h3 id="confirm-delete-bidang-title" className="font-bold text-base">
                Konfirmasi Hapus Bidang
              </h3>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              Apakah Anda yakin ingin menghapus bidang{' '}
              <strong className="text-zinc-900 dark:text-zinc-100">{deletingBidang.nama}</strong>?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingBidang(null)}
                className="px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteBidang}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ya, Hapus Bidang</span>
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* CONFIRM DELETE SATUAN MODAL */}
      {deletingSatuan && (
        <ModalPortal
          onClose={() => setDeletingSatuan(null)}
          maxWidthClass="max-w-md"
          ariaLabelledBy="confirm-delete-satuan-title"
        >
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h3 id="confirm-delete-satuan-title" className="font-bold text-base">
                Konfirmasi Hapus Satuan
              </h3>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              Apakah Anda yakin ingin menghapus satuan ukuran{' '}
              <strong className="text-zinc-900 dark:text-zinc-100">{deletingSatuan.nama}</strong>?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingSatuan(null)}
                className="px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteSatuan}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ya, Hapus Satuan</span>
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* RESET DATA PEGAWAI & MASTER MODAL */}
      {isResetPegawaiModalOpen && (
        <ModalPortal
          onClose={() => setIsResetPegawaiModalOpen(false)}
          maxWidthClass="max-w-lg"
          ariaLabelledBy="reset-master-title"
        >
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <RotateCcw className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h3 id="reset-master-title" className="font-bold text-base text-zinc-900 dark:text-zinc-100">
                Reset Data Pegawai &amp; Master SKPD
              </h3>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              Pilih opsi reset untuk mengembalikan daftar pegawai, bidang, dan satuan ke data awal
              sistem atau mengosongkan seluruh daftar pegawai sebelum melakukan import ulang.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={handleResetPegawaiToDefault}
                className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-100/70 dark:hover:bg-amber-900/30 text-left transition-colors"
              >
                <div className="font-bold text-xs text-amber-900 dark:text-amber-300">
                  Pulihkan Data Default Awal
                </div>
                <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1">
                  Kembalikan 6 pegawai contoh, 4 bidang SKPD, dan daftar satuan bawaan.
                </div>
              </button>

              <button
                type="button"
                onClick={handleClearAllPegawai}
                className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-50/50 dark:bg-rose-950/20 hover:bg-rose-100/70 dark:hover:bg-rose-900/30 text-left transition-colors"
              >
                <div className="font-bold text-xs text-rose-800 dark:text-rose-300">
                  Kosongkan Semua Pegawai (0 Data)
                </div>
                <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1">
                  Hapus seluruh pegawai agar siap diisi baru lewat fitur Import Excel/TSV.
                </div>
              </button>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setIsResetPegawaiModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-semibold hover:bg-zinc-300 dark:hover:bg-zinc-700"
              >
                Batal
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* MODAL IMPORT DATA PEGAWAI */}
      {isImportPegawaiOpen && (
        <ImportPegawaiModal
          existingPegawai={masterState.pegawaiList}
          existingBidang={masterState.bidangList}
          onClose={() => setIsImportPegawaiOpen(false)}
          onImportSuccess={handleImportSuccess}
        />
      )}
    </div>
  );
};
