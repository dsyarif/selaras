/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface InfoTooltipProps {
  title?: string;
  description: string;
  side?: 'top' | 'bottom';
  align?: 'start' | 'center' | 'end';
  className?: string;
  children: React.ReactNode;
}

/**
 * Tooltip / popup ringan saat hover saja untuk membantu pegawai
 * memahami fungsi setiap tombol dan tab di Portal Pegawai.
 */
export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  title,
  description,
  side = 'bottom',
  align = 'center',
  className = '',
  children,
}) => {
  const posClass = side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2';
  const alignClass =
    align === 'start'
      ? 'left-0'
      : align === 'end'
      ? 'right-0'
      : 'left-1/2 -translate-x-1/2';

  return (
    <span className={`relative inline-flex group/tip ${className}`}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none opacity-0 invisible group-hover/tip:opacity-100 group-hover/tip:visible transition-opacity duration-150 delay-150 absolute z-50 ${posClass} ${alignClass} w-max max-w-[240px] rounded-xl bg-zinc-900 dark:bg-zinc-100 text-zinc-100 dark:text-zinc-900 px-3 py-2 text-left shadow-lg border border-zinc-700/80 dark:border-zinc-300 whitespace-normal`}
      >
        {title && (
          <span className="block text-[11px] font-bold leading-snug mb-0.5 text-amber-300 dark:text-amber-700">
            {title}
          </span>
        )}
        <span className="block text-[11px] leading-snug font-normal text-zinc-200 dark:text-zinc-800">
          {description}
        </span>
      </span>
    </span>
  );
};
