/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AuthSession } from './authSession';

export function getAuditActorName(
  session: AuthSession | null | undefined
): string {
  if (!session) return 'Admin SKPD';
  if (session.role === 'admin' && session.activeViewMode === 'pegawai') {
    return `${session.displayName || 'Admin SKPD'} (Pratinjau)`;
  }
  return session.displayName || session.username || 'Admin SKPD';
}

export function formatAuditStamp(
  updatedAt?: string,
  updatedBy?: string
): string {
  const actor = String(updatedBy || '').trim();
  const rawDate = String(updatedAt || '').trim();
  let dateLabel = '';
  if (rawDate) {
    const dt = new Date(rawDate);
    if (!Number.isNaN(dt.getTime())) {
      const tgl = dt.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      const jam = dt.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      dateLabel = `${tgl} ${jam}`;
    }
  }
  if (actor && dateLabel) return `${actor} · ${dateLabel}`;
  if (actor) return actor;
  return dateLabel;
}
