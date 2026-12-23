/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';

/**
 * Synchronizes document.body.style.overflow with the actual presence
 * of rendered [data-modal-portal="true"] elements in the DOM.
 * This guarantees the page can NEVER get stuck unscrollable when no modal is open.
 */
export function syncBodyScrollLock(): void {
  if (typeof document === 'undefined') return;
  const openModals = document.querySelectorAll('[data-modal-portal="true"]');
  if (openModals.length > 0) {
    document.body.style.overflow = 'hidden';
  } else {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  }
}

// Immediately unlock any stuck body overflow on module load / HMR reload
if (typeof document !== 'undefined') {
  syncBodyScrollLock();
}

export function useLockBodyScroll(isLocked: boolean = true): void {
  useEffect(() => {
    // Run on next microtask/frame after portal DOM nodes mount/unmount
    syncBodyScrollLock();
    const timer = window.setTimeout(syncBodyScrollLock, 10);

    return () => {
      window.clearTimeout(timer);
      syncBodyScrollLock();
      window.setTimeout(syncBodyScrollLock, 10);
    };
  }, [isLocked]);
}
