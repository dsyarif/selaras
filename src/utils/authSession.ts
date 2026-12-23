/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MasterPegawai } from '../types/master';
import type {
  ComputedRealisasiCollection,
  ComputedRealisasiRow,
} from './realisasiData';

export const AUTH_SESSION_STORAGE_KEY = 'sim_selaras_auth_session_v1';
export const DEFAULT_ADMIN_USERNAME = 'admin';
export const DEFAULT_ADMIN_PASSWORD = 'admin123';

export type UserRole = 'admin' | 'pegawai';

export interface AuthSession {
  role: UserRole;
  activeViewMode: UserRole;
  canSwitchToAdmin: boolean;
  username: string;
  pegawaiId?: string;
  pegawaiNip?: string;
  previewPegawaiNip?: string;
  displayName: string;
  jabatan: string;
  bidangNama: string;
  loggedInAt: string;
}

export interface AuthAttemptResult {
  ok: boolean;
  session?: AuthSession;
  error?: string;
}

export interface PegawaiPohonNode {
  row: ComputedRealisasiRow;
  isOwnedByPegawai: boolean;
  children: PegawaiPohonNode[];
}

export interface PegawaiPohonResult {
  treeRoots: PegawaiPohonNode[];
  ownedRows: ComputedRealisasiRow[];
}

export function normalizeNipKey(nip: string | undefined | null): string {
  return String(nip || '')
    .replace(/\s+/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
}

export function nipListIncludes(
  nips: string[] | undefined,
  targetNip: string | undefined
): boolean {
  const normTarget = normalizeNipKey(targetNip);
  if (!normTarget || !Array.isArray(nips) || nips.length === 0) return false;
  return nips.some((n) => normalizeNipKey(n) === normTarget);
}

export function authenticateUser(
  identifierRaw: string,
  passwordRaw: string,
  pegawaiList: MasterPegawai[]
): AuthAttemptResult {
  const identifier = identifierRaw.trim();
  const password = passwordRaw.trim();

  if (!identifier) {
    return { ok: false, error: 'Masukkan NIP pegawai atau username admin.' };
  }
  if (!password) {
    return { ok: false, error: 'Masukkan kata sandi terlebih dahulu.' };
  }

  // 1. Akun Admin SKPD
  if (identifier.toLowerCase() === DEFAULT_ADMIN_USERNAME) {
    if (password !== DEFAULT_ADMIN_PASSWORD) {
      return { ok: false, error: 'Kata sandi admin tidak sesuai.' };
    }
    return {
      ok: true,
      session: {
        role: 'admin',
        activeViewMode: 'admin',
        canSwitchToAdmin: true,
        username: DEFAULT_ADMIN_USERNAME,
        displayName: 'Admin SKPD',
        jabatan: 'Administrator Perencanaan & Evaluasi',
        bidangNama: 'BKPSDM',
        loggedInAt: new Date().toISOString(),
      },
    };
  }

  // 2. Akun Pegawai (berdasarkan NIP atau email)
  const normId = normalizeNipKey(identifier);
  const matchedPegawai = pegawaiList.find(
    (p) =>
      (normId.length > 0 && normalizeNipKey(p.nip) === normId) ||
      (p.email && p.email.trim().toLowerCase() === identifier.toLowerCase())
  );

  if (!matchedPegawai) {
    return {
      ok: false,
      error: 'NIP tidak ditemukan pada Data Master Pegawai.',
    };
  }

  if (
    matchedPegawai.status === 'Pensiun' ||
    matchedPegawai.status === 'Tidak Aktif'
  ) {
    return {
      ok: false,
      error: `Akun pegawai berstatus "${matchedPegawai.status}" dan tidak dapat masuk ke sistem.`,
    };
  }

  const storedPwd = (matchedPegawai.passwordLogin || '').trim();
  const normalizedDefaultNip = normalizeNipKey(matchedPegawai.nip);
  const passwordValid = storedPwd
    ? password === storedPwd ||
      normalizeNipKey(password) === normalizeNipKey(storedPwd)
    : password === matchedPegawai.nip ||
      normalizeNipKey(password) === normalizedDefaultNip;

  if (!passwordValid) {
    return {
      ok: false,
      error: 'Kata sandi tidak sesuai. Default kata sandi pegawai adalah NIP.',
    };
  }

  const canSwitchToAdmin =
    matchedPegawai.peran === 'Perencana' ||
    matchedPegawai.peran === 'Kepala SKPD';

  return {
    ok: true,
    session: {
      role: 'pegawai',
      activeViewMode: 'pegawai',
      canSwitchToAdmin,
      username: matchedPegawai.nip,
      pegawaiId: matchedPegawai.id,
      pegawaiNip: matchedPegawai.nip,
      displayName: matchedPegawai.nama,
      jabatan: matchedPegawai.jabatan,
      bidangNama: matchedPegawai.bidangNama,
      loggedInAt: new Date().toISOString(),
    },
  };
}

export function loadAuthSessionFromStorage(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (
      parsed &&
      (parsed.role === 'admin' || parsed.role === 'pegawai') &&
      parsed.username
    ) {
      return parsed;
    }
  } catch {
    // Abaikan jika gagal membaca session
  }
  return null;
}

export function saveAuthSessionToStorage(session: AuthSession): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Abaikan jika storage penuh
  }
}

export function clearAuthSessionStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    // Abaikan
  }
}

/**
 * Membangun Pohon Kinerja pribadi yang dipangkas secara ketat sehingga hanya menampilkan
 * cabang Tujuan -> Sasaran -> Program -> Kegiatan -> Sub Kegiatan yang mengarah ke
 * indikator yang diampu oleh `pegawaiNip`.
 */
export function buildPegawaiPohonKinerjaTree(
  computed: ComputedRealisasiCollection,
  pegawaiNip: string,
  options?: { isKepalaOpd?: boolean }
): PegawaiPohonResult {
  const normTarget = normalizeNipKey(pegawaiNip);
  if (!normTarget) {
    return { treeRoots: [], ownedRows: [] };
  }

  const allFlatRows: ComputedRealisasiRow[] = [
    ...computed.tujuanRows,
    ...computed.sasaranRows,
    ...computed.programRows,
    ...computed.kegiatanRows,
    ...computed.subkegiatanRows,
  ];
  const hasExplicitOwner = allFlatRows.some((r) =>
    nipListIncludes(r.pengampuNips, normTarget)
  );
  const useKepalaOpdFallback = Boolean(options?.isKepalaOpd) && !hasExplicitOwner;

  const isRowOwned = (row: ComputedRealisasiRow): boolean => {
    if (nipListIncludes(row.pengampuNips, normTarget)) return true;
    if (
      useKepalaOpdFallback &&
      (row.level === 'indikator_tujuan' || row.level === 'indikator_sasaran')
    ) {
      return true;
    }
    return false;
  };

  const ownedRowsMap = new Map<string, ComputedRealisasiRow>();
  const visitedInTree = new Set<string>();

  const buildBranch = (
    row: ComputedRealisasiRow,
    ancestors: Set<string>
  ): PegawaiPohonNode | null => {
    const nodeKey = `${row.level}__${row.refId}`;
    if (ancestors.has(nodeKey)) return null;

    const nextAncestors = new Set(ancestors);
    nextAncestors.add(nodeKey);

    const isOwned = isRowOwned(row);
    if (isOwned) {
      ownedRowsMap.set(row.key, row);
    }

    const childNodes: PegawaiPohonNode[] = [];
    for (const ref of row.childRefs || []) {
      const childRow = computed.byNodeKey.get(`${ref.level}__${ref.refId}`);
      if (!childRow) continue;
      const prunedChild = buildBranch(childRow, nextAncestors);
      if (prunedChild) {
        childNodes.push(prunedChild);
      }
    }

    if (!isOwned && childNodes.length === 0) {
      return null;
    }

    visitedInTree.add(row.key);
    return {
      row,
      isOwnedByPegawai: isOwned,
      children: childNodes,
    };
  };

  const treeRoots: PegawaiPohonNode[] = [];
  const rootCandidates =
    computed.tujuanRows.length > 0
      ? computed.tujuanRows
      : computed.sasaranRows.length > 0
      ? computed.sasaranRows
      : computed.programRows;

  for (const rootRow of rootCandidates) {
    const branch = buildBranch(rootRow, new Set());
    if (branch) {
      treeRoots.push(branch);
    }
  }

  // Tangkap node orphan yang diampu pegawai namun belum terhubung ke root Tujuan
  for (const r of allFlatRows) {
    if (isRowOwned(r)) {
      ownedRowsMap.set(r.key, r);
      if (!visitedInTree.has(r.key)) {
        const orphanBranch = buildBranch(r, new Set());
        if (orphanBranch) {
          treeRoots.push(orphanBranch);
        }
      }
    }
  }

  return {
    treeRoots,
    ownedRows: Array.from(ownedRowsMap.values()),
  };
}
