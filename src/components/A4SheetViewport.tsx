/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';

// Ukuran fisik kertas ISO A4 pada resolusi layar standar 96 DPI:
// A4 Portrait  (210 mm x 297 mm) = 794 px x 1123 px
// A4 Landscape (297 mm x 210 mm) = 1123 px x 794 px
export const A4_PORTRAIT_WIDTH_PX = 794;
export const A4_PORTRAIT_HEIGHT_PX = 1123;
export const A4_LANDSCAPE_WIDTH_PX = 1123;
export const A4_LANDSCAPE_HEIGHT_PX = 794;

interface A4SheetViewportProps {
  orientation?: 'portrait' | 'landscape';
  zoomMode?: 'fit' | 'actual';
  style?: React.CSSProperties;
  className?: string;
  children: React.ReactNode;
}

/**
 * Menjaga ukuran lembar pratinjau tetap presisi A4 (794x1123 px atau 1123x794 px)
 * sekaligus melakukan penskalaan proporsional otomatis pada layar sempit/mobile
 * tanpa memotong sisi kanan tabel maupun menyisakan ruang kosong di bawahnya.
 */
export const A4SheetViewport: React.FC<A4SheetViewportProps> = ({
  orientation = 'portrait',
  zoomMode = 'fit',
  style,
  className = '',
  children,
}) => {
  const sheetW =
    orientation === 'landscape'
      ? A4_LANDSCAPE_WIDTH_PX
      : A4_PORTRAIT_WIDTH_PX;
  const sheetMinH =
    orientation === 'landscape'
      ? A4_LANDSCAPE_HEIGHT_PX
      : A4_PORTRAIT_HEIGHT_PX;

  const hostRef = useRef<HTMLDivElement | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);
  const [hostWidth, setHostWidth] = useState<number>(sheetW);
  const [sheetHeight, setSheetHeight] = useState<number>(sheetMinH);

  useEffect(() => {
    const hostEl = hostRef.current;
    const artEl = articleRef.current;
    if (!hostEl || !artEl || typeof ResizeObserver === 'undefined') return;

    const updateSizes = () => {
      if (hostRef.current) {
        setHostWidth(hostRef.current.clientWidth || sheetW);
      }
      if (articleRef.current) {
        setSheetHeight(
          Math.max(sheetMinH, articleRef.current.offsetHeight || sheetMinH)
        );
      }
    };

    updateSizes();
    const ro = new ResizeObserver(updateSizes);
    ro.observe(hostEl);
    ro.observe(artEl);
    return () => ro.disconnect();
  }, [sheetW, sheetMinH]);

  const rawScale = hostWidth > 0 ? Math.min(1, hostWidth / sheetW) : 1;
  const scale = zoomMode === 'fit' ? rawScale : 1;
  const isScaled = scale < 0.999;

  return (
    <div
      ref={hostRef}
      className={`w-full ${
        zoomMode === 'actual' ? 'overflow-x-auto pb-2' : 'overflow-hidden'
      }`}
    >
      <div
        style={{
          width: isScaled ? `${Math.floor(sheetW * scale)}px` : `${sheetW}px`,
          height: isScaled ? `${Math.ceil(sheetHeight * scale)}px` : 'auto',
          margin: '0 auto',
        }}
      >
        <article
          ref={articleRef}
          style={{
            ...style,
            width: `${sheetW}px`,
            minHeight: `${sheetMinH}px`,
            transform: isScaled ? `scale(${scale})` : undefined,
            transformOrigin: 'top left',
          }}
          className={`bg-white text-black rounded-xs shadow-md border border-zinc-300 ${className}`}
        >
          {children}
        </article>
      </div>
    </div>
  );
};
