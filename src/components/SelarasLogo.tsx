/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface SelarasLogoProps {
  className?: string;
}

export const SelarasLogo: React.FC<SelarasLogoProps> = ({
  className = 'w-8 h-8',
}) => {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="selarasLogoBg"
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#b45309" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <linearGradient
          id="selarasLogoLine"
          x1="14"
          y1="42"
          x2="50"
          y2="16"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#selarasLogoBg)" />
      <rect
        x="14"
        y="36"
        width="8"
        height="14"
        rx="3"
        fill="#ffffff"
        fillOpacity="0.72"
      />
      <rect
        x="28"
        y="28"
        width="8"
        height="22"
        rx="3"
        fill="#ffffff"
        fillOpacity="0.88"
      />
      <rect x="42" y="19" width="8" height="31" rx="3" fill="#ffffff" />
      <path
        d="M14 31L29 22L48 13"
        stroke="url(#selarasLogoLine)"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="48" cy="13" r="3.5" fill="#34d399" />
    </svg>
  );
};
