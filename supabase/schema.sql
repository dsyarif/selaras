-- Skema Database Supabase untuk Sistem Informasi Manajemen Renstra & Renja SKPD
-- Jalankan seluruh skrip ini di Supabase Dashboard -> SQL Editor -> New Query -> Run

-- Fungsi otomatis pembaruan kolom updated_at
CREATE OR REPLACE FUNCTION public.sim_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. Tabel Slice State Struktural & Konfigurasi (Master Bidang/Satuan/WaliKota, Renstra, Renja, Angkas, Periode)
CREATE TABLE IF NOT EXISTS public.sim_state_slices (
  slice_key TEXT PRIMARY KEY,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_sim_state_slices_updated_at ON public.sim_state_slices;
CREATE TRIGGER trg_sim_state_slices_updated_at
BEFORE UPDATE ON public.sim_state_slices
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

-- 2. Tabel Granular Data Pegawai (mendukung update profil & sandi per individu tanpa konflik)
CREATE TABLE IF NOT EXISTS public.sim_pegawai (
  id TEXT PRIMARY KEY,
  nip TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  jabatan TEXT NOT NULL DEFAULT '',
  bidang_id TEXT NOT NULL DEFAULT '',
  bidang_nama TEXT NOT NULL DEFAULT '',
  peran TEXT NOT NULL DEFAULT '',
  status_kepegawaian TEXT NOT NULL DEFAULT 'PNS',
  pangkat_golongan TEXT,
  tingkat_jabatan_pk TEXT,
  atasan_nip TEXT,
  status TEXT NOT NULL DEFAULT 'Aktif',
  password_hash TEXT,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sim_pegawai_bidang ON public.sim_pegawai (bidang_id);
CREATE INDEX IF NOT EXISTS idx_sim_pegawai_nip ON public.sim_pegawai (nip);

DROP TRIGGER IF EXISTS trg_sim_pegawai_updated_at ON public.sim_pegawai;
CREATE TRIGGER trg_sim_pegawai_updated_at
BEFORE UPDATE ON public.sim_pegawai
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

-- 3. Tabel Granular Target Rencana Aksi (Renaksi) per Indikator & Tahapan
CREATE TABLE IF NOT EXISTS public.sim_renaksi_records (
  record_key TEXT PRIMARY KEY,
  tahapan TEXT NOT NULL CHECK (tahapan IN ('penetapan', 'perubahan')),
  year INTEGER NOT NULL,
  level TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sim_renaksi_year_tahapan ON public.sim_renaksi_records (year, tahapan);

DROP TRIGGER IF EXISTS trg_sim_renaksi_updated_at ON public.sim_renaksi_records;
CREATE TRIGGER trg_sim_renaksi_updated_at
BEFORE UPDATE ON public.sim_renaksi_records
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

-- 4. Tabel Granular Realisasi Kinerja Triwulan per Indikator & Tahapan (bebas race-condition antar pegawai)
CREATE TABLE IF NOT EXISTS public.sim_realisasi_kinerja (
  record_key TEXT PRIMARY KEY,
  tahapan TEXT NOT NULL CHECK (tahapan IN ('penetapan', 'perubahan')),
  year INTEGER NOT NULL,
  level TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sim_realisasi_kinerja_year_tahapan ON public.sim_realisasi_kinerja (year, tahapan);

DROP TRIGGER IF EXISTS trg_sim_realisasi_kinerja_updated_at ON public.sim_realisasi_kinerja;
CREATE TRIGGER trg_sim_realisasi_kinerja_updated_at
BEFORE UPDATE ON public.sim_realisasi_kinerja
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

-- 5. Tabel Realisasi Anggaran Bulanan (SP2D) per Tahun-Bulan
CREATE TABLE IF NOT EXISTS public.sim_realisasi_anggaran_bulanan (
  bulan_key TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  file_name TEXT NOT NULL DEFAULT '',
  item_count INTEGER NOT NULL DEFAULT 0,
  total_netto NUMERIC(18, 2) NOT NULL DEFAULT 0,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sim_realisasi_anggaran_year ON public.sim_realisasi_anggaran_bulanan (year, month);

DROP TRIGGER IF EXISTS trg_sim_realisasi_anggaran_updated_at ON public.sim_realisasi_anggaran_bulanan;
CREATE TRIGGER trg_sim_realisasi_anggaran_updated_at
BEFORE UPDATE ON public.sim_realisasi_anggaran_bulanan
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

-- 6. Tabel Granular Uraian Tugas Individu, Tim Kerja, & P3KPW Lintas Tahun
CREATE TABLE IF NOT EXISTS public.sim_uraian_tugas (
  id TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  jenis TEXT NOT NULL,
  bidang_id TEXT NOT NULL DEFAULT '',
  pengampu_nips TEXT[] NOT NULL DEFAULT '{}',
  uraian_tugas TEXT NOT NULL DEFAULT '',
  indikator TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sim_uraian_tugas_year ON public.sim_uraian_tugas (year);
CREATE INDEX IF NOT EXISTS idx_sim_uraian_tugas_pengampu ON public.sim_uraian_tugas USING GIN (pengampu_nips);

DROP TRIGGER IF EXISTS trg_sim_uraian_tugas_updated_at ON public.sim_uraian_tugas;
CREATE TRIGGER trg_sim_uraian_tugas_updated_at
BEFORE UPDATE ON public.sim_uraian_tugas
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

-- 7. Tabel Granular Narasi Laporan Kinerja (LKj) per Pegawai, Tahun, & Periode
CREATE TABLE IF NOT EXISTS public.sim_lkj_narratives (
  record_key TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  periode TEXT NOT NULL,
  pegawai_nip TEXT NOT NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sim_lkj_year_nip ON public.sim_lkj_narratives (year, pegawai_nip);

DROP TRIGGER IF EXISTS trg_sim_lkj_updated_at ON public.sim_lkj_narratives;
CREATE TRIGGER trg_sim_lkj_updated_at
BEFORE UPDATE ON public.sim_lkj_narratives
FOR EACH ROW EXECUTE FUNCTION public.sim_touch_updated_at();

-- Aktifkan Row Level Security (RLS) dan kebijakan akses API untuk fase operasional awal
-- Catatan: Saat autentikasi server-side / Supabase Auth diaktifkan penuh nanti,
-- kebijakan ini dapat diperketat per auth.uid() / klaim NIP.
ALTER TABLE public.sim_state_slices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_pegawai ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_renaksi_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_realisasi_kinerja ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_realisasi_anggaran_bulanan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_uraian_tugas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_lkj_narratives ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'sim_state_slices',
    'sim_pegawai',
    'sim_renaksi_records',
    'sim_realisasi_kinerja',
    'sim_realisasi_anggaran_bulanan',
    'sim_uraian_tugas',
    'sim_lkj_narratives'
  ]
  LOOP
    EXECUTE format('REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLE public.%I FROM anon, authenticated;', tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO anon, authenticated;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS sim_anon_full_access ON public.%I;', tbl);
    EXECUTE format(
      'CREATE POLICY sim_anon_full_access ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);',
      tbl
    );
  END LOOP;
END;
$$;

NOTIFY pgrst, 'reload schema';
