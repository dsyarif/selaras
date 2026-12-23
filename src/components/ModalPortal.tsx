/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { syncBodyScrollLock } from '../utils/useLockBodyScroll';

interface ModalPortalProps {
  children: React.ReactNode;
  onClose?: () => void;
  maxWidthClass?: string;
  ariaLabelledBy?: string;
}

/**
 * Renders any modal directly into document.body via React Portal at z-[999].
 * Ensures modals are NEVER trapped behind sticky topbar (z-30) or sidebar (z-40),
 * and locks background scroll strictly while mounted in DOM.
 */
export const ModalPortal: React.FC<ModalPortalProps> = ({
  children,
  onClose,
  maxWidthClass = 'max-w-2xl',
  ariaLabelledBy,
}) => {
  useEffect(() => {
    syncBodyScrollLock();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.setTimeout(syncBodyScrollLock, 0);
    };
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      data-modal-portal="true"
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center p-2 sm:p-6 bg-zinc-950/75 backdrop-blur-xs overflow-y-auto overscroll-contain animate-fade-in"
    >
      <div
        className={`relative sm:my-auto w-full ${maxWidthClass} bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[90dvh] overflow-hidden text-zinc-900 dark:text-zinc-100`}
      >
        {children}
      </div>
    </div>,
    document.body
  );
};
