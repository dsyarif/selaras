/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { formatRupiahPk } from './dokumenPkData';
import {
  DokumenLkjModel,
  parseTupoksiBlocks,
  renderCoverLinesSvg,
  SKALA_ORDINAL_ROWS,
} from './dokumenLkjData';

function xmlEscape(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function htmlEscape(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatPct(val: number | null): string {
  if (val === null || Number.isNaN(val)) return '-';
  const rounded = Math.round(val * 100) / 100;
  return `${String(rounded)}%`;
}

// CRC-32 + STORE ZIP writer untuk berkas OOXML .docx murni
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

function buildStoreZip(entries: ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  entries.forEach((entry) => {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  });

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const output = new Uint8Array(offset + centralSize + eocd.length);
  let pos = 0;
  for (const p of localParts) {
    output.set(p, pos);
    pos += p.length;
  }
  for (const p of centralParts) {
    output.set(p, pos);
    pos += p.length;
  }
  output.set(eocd, pos);
  return output;
}

const FONT_NAME = 'Cambria';
const BAB_ACCENT_HEX = '943634';
const FORMULA_BORDER_HEX = 'C0504D';

// A4 Portrait: 210mm x 297mm = 11906 x 16838 dxa
// Margin Top/Bottom = 3 cm (1701 dxa), Left/Right = 2.3 cm (1304 dxa)
const PG_W = 11906;
const PG_H = 16838;
const MAR_TB = 1701;
const MAR_LR = 1304;
const USABLE_W = PG_W - 2 * MAR_LR; // 9298 dxa

// Indentation sesuai template resmi LKj BKPSDM:
// Sub-bab (A., B., C.) pada 0 dxa, teks judul pada 426 dxa (0.75 cm)
// Paragraf isi di bawah sub-bab: left = 426 dxa, baris pertama menjorok = 708 dxa (1.25 cm)
const SUB_INDENT_LEFT = 426;
const PARA_FIRST_LINE = 708;
const LIST_INDENT_LEFT = 780;
const LIST_HANGING = 354;

// Ruang vertikal khusus Anchor TTE (~3.2 cm = 1800 dxa) agar TTE tidak menimpa jabatan maupun nama
const TTE_ROW_HEIGHT_DXA = 1800;

function wRun(
  text: string,
  opts?: {
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    size?: number;
    color?: string;
  }
): string {
  const sz = opts?.size ?? 24; // Default 12pt Cambria
  const rPr = [
    `<w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/>`,
    opts?.bold ? '<w:b/>' : '',
    opts?.italic ? '<w:i/>' : '',
    opts?.underline ? '<w:u w:val="single"/>' : '',
    opts?.color ? `<w:color w:val="${opts.color}"/>` : '',
    `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`,
  ].join('');
  return `<w:r><w:rPr>${rPr}</w:rPr><w:t xml:space="preserve">${xmlEscape(
    text
  )}</w:t></w:r>`;
}

function wMultilineRuns(
  text: string,
  opts?: { bold?: boolean; size?: number }
): string {
  const lines = String(text || '').split(/\r?\n/);
  return lines
    .map((ln, idx) =>
      idx === 0 ? wRun(ln, opts) : `<w:r><w:br/></w:r>${wRun(ln, opts)}`
    )
    .join('');
}

function wTab(size = 24): string {
  return `<w:r><w:rPr><w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr><w:tab/></w:r>`;
}

function wPara(
  runsXml: string,
  opts?: {
    align?: 'left' | 'center' | 'right' | 'both';
    spaceBefore?: number;
    spaceAfter?: number;
    line?: number;
    indentLeft?: number;
    firstLine?: number;
    hanging?: number;
    pageBreakBefore?: boolean;
    keepNext?: boolean;
    bottomBorderColor?: string;
    bottomBorderSz?: number;
    tabLeftPos?: number;
    tabRightDotPos?: number;
    sectPrXml?: string;
    bookmark?: { id: number; name: string };
    styleId?: string;
    outlineLvl?: number;
  }
): string {
  const pStyle = opts?.styleId ? `<w:pStyle w:val="${opts.styleId}"/>` : '';
  const oLvl =
    opts?.outlineLvl !== undefined
      ? `<w:outlineLvl w:val="${opts.outlineLvl}"/>`
      : '';
  const jc = opts?.align ? `<w:jc w:val="${opts.align}"/>` : '';
  const pb = opts?.pageBreakBefore ? '<w:pageBreakBefore/>' : '';
  const kn = opts?.keepNext ? '<w:keepNext/>' : '';
  const bdr = opts?.bottomBorderColor
    ? `<w:pBdr><w:bottom w:val="single" w:sz="${
        opts.bottomBorderSz ?? 12
      }" w:space="6" w:color="${opts.bottomBorderColor}"/></w:pBdr>`
    : '';
  const tabDefs: string[] = [];
  if (opts?.tabLeftPos) {
    tabDefs.push(`<w:tab w:val="left" w:pos="${opts.tabLeftPos}"/>`);
  }
  if (opts?.tabRightDotPos) {
    tabDefs.push(
      `<w:tab w:val="right" w:leader="dot" w:pos="${opts.tabRightDotPos}"/>`
    );
  }
  const tabs = tabDefs.length > 0 ? `<w:tabs>${tabDefs.join('')}</w:tabs>` : '';
  const spacing = `<w:spacing w:before="${opts?.spaceBefore ?? 0}" w:after="${
    opts?.spaceAfter ?? 100
  }" w:line="${opts?.line ?? 360}" w:lineRule="auto"/>`;

  const indAttrs: string[] = [];
  if (opts?.indentLeft !== undefined) indAttrs.push(`w:left="${opts.indentLeft}"`);
  if (opts?.hanging !== undefined) {
    indAttrs.push(`w:hanging="${opts.hanging}"`);
  } else if (opts?.firstLine !== undefined) {
    indAttrs.push(`w:firstLine="${opts.firstLine}"`);
  }
  const ind = indAttrs.length > 0 ? `<w:ind ${indAttrs.join(' ')}/>` : '';
  const sect = opts?.sectPrXml || '';
  const bodyRuns = opts?.bookmark
    ? `<w:bookmarkStart w:id="${opts.bookmark.id}" w:name="${xmlEscape(
        opts.bookmark.name
      )}"/>${runsXml}<w:bookmarkEnd w:id="${opts.bookmark.id}"/>`
    : runsXml;
  return `<w:p><w:pPr>${pStyle}${pb}${kn}${bdr}${tabs}${jc}${spacing}${ind}${oLvl}${sect}</w:pPr>${bodyRuns}</w:p>`;
}

export function tocBookmarkName(tocTarget: string): string {
  return `lkj_${tocTarget.replace(/[^a-zA-Z0-9_]/g, '_')}`;
}

function wPageRefField(
  bookmarkName: string,
  cachedPage: string,
  opts?: { bold?: boolean; size?: number }
): string {
  const sz = opts?.size ?? 24;
  const bold = opts?.bold ? '<w:b/><w:bCs/>' : '';
  const rPr = `<w:rPr><w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/>${bold}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;
  return [
    `<w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r>`,
    `<w:r>${rPr}<w:instrText xml:space="preserve"> PAGEREF ${xmlEscape(
      bookmarkName
    )} \\h </w:instrText></w:r>`,
    `<w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r>`,
    `<w:r>${rPr}<w:t>${xmlEscape(cachedPage)}</w:t></w:r>`,
    `<w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>`,
  ].join('');
}

function wSeqField(
  seqName: string,
  cachedValue: string,
  opts?: { bold?: boolean; size?: number }
): string {
  const sz = opts?.size ?? 22;
  const bold = opts?.bold ? '<w:b/><w:bCs/>' : '';
  const rPr = `<w:rPr><w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/>${bold}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;
  return [
    `<w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r>`,
    `<w:r>${rPr}<w:instrText xml:space="preserve"> SEQ ${xmlEscape(
      seqName
    )} \\* ARABIC \\r ${xmlEscape(cachedValue)} </w:instrText></w:r>`,
    `<w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r>`,
    `<w:r>${rPr}<w:t>${xmlEscape(cachedValue)}</w:t></w:r>`,
    `<w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>`,
  ].join('');
}

function wCaptionPara(
  label: 'Tabel' | 'Gambar',
  chapterNum: number,
  seqNum: number,
  title: string,
  opts?: { spaceAfter?: number; bookmark?: { id: number; name: string } }
): string {
  const runs = [
    wRun(`${label} ${chapterNum}. `, { bold: true, size: 22 }),
    wSeqField(label, String(seqNum), { bold: true, size: 22 }),
    wRun(` ${title}`, { bold: true, size: 22 }),
  ].join('');
  return wPara(runs, {
    styleId: 'Caption',
    align: 'center',
    keepNext: true,
    spaceAfter: opts?.spaceAfter ?? 80,
    line: 280,
    bookmark: opts?.bookmark,
  });
}

function wTocFieldBlock(instruction: string, cachedXml: string): string {
  const rPr = `<w:rPr><w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>`;
  return [
    wPara(
      [
        `<w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r>`,
        `<w:r>${rPr}<w:instrText xml:space="preserve"> ${xmlEscape(
          instruction
        )} </w:instrText></w:r>`,
        `<w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r>`,
      ].join(''),
      { spaceBefore: 0, spaceAfter: 0, line: 240 }
    ),
    cachedXml,
    wPara(`<w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>`, {
      spaceBefore: 0,
      spaceAfter: 0,
      line: 240,
    }),
  ].join('');
}

function wBabHeading(
  babNum: string,
  babTitle: string,
  pageBreakBefore = false,
  bookmark?: { id: number; name: string }
): string {
  // Single Heading1 paragraph with line break so Navigation Pane & Word TOC display "BAB I PENDAHULUAN" on one line.
  return wPara(
    `${wRun(babNum, { bold: true, size: 48, color: BAB_ACCENT_HEX })}<w:r><w:br/></w:r>${wRun(
      babTitle,
      { bold: true, size: 48, color: BAB_ACCENT_HEX }
    )}`,
    {
      styleId: 'Heading1',
      outlineLvl: 0,
      align: 'left',
      pageBreakBefore,
      keepNext: true,
      spaceBefore: 0,
      spaceAfter: 240,
      line: 260,
      bottomBorderColor: BAB_ACCENT_HEX,
      bottomBorderSz: 12,
      bookmark,
    }
  );
}

function wSubHeading(
  letterWithDot: string,
  titleText: string,
  spaceBefore = 0,
  bookmark?: { id: number; name: string }
): string {
  return wPara(
    `${wRun(letterWithDot, { bold: true, size: 24 })}${wTab(24)}${wRun(
      titleText,
      { bold: true, size: 24 }
    )}`,
    {
      styleId: 'Heading2',
      outlineLvl: 1,
      align: 'left',
      keepNext: true,
      indentLeft: SUB_INDENT_LEFT,
      hanging: SUB_INDENT_LEFT,
      tabLeftPos: SUB_INDENT_LEFT,
      spaceBefore,
      spaceAfter: 80,
      line: 360,
      bookmark,
    }
  );
}

function wBodyPara(
  runsXml: string,
  opts?: { spaceBefore?: number; spaceAfter?: number; inSubSection?: boolean }
): string {
  const inSub = opts?.inSubSection !== false;
  return wPara(runsXml, {
    align: 'both',
    indentLeft: inSub ? SUB_INDENT_LEFT : 0,
    firstLine: PARA_FIRST_LINE,
    spaceBefore: opts?.spaceBefore ?? 0,
    spaceAfter: opts?.spaceAfter ?? 80,
    line: 360,
  });
}

function wListItemPara(
  numStr: string,
  text: string,
  opts?: { spaceBefore?: number; spaceAfter?: number }
): string {
  return wPara(
    `${wRun(numStr, { size: 24 })}${wTab(24)}${wRun(text, { size: 24 })}`,
    {
      align: 'both',
      indentLeft: LIST_INDENT_LEFT,
      hanging: LIST_HANGING,
      tabLeftPos: LIST_INDENT_LEFT,
      spaceBefore: opts?.spaceBefore ?? 0,
      spaceAfter: opts?.spaceAfter ?? 40,
      line: 360,
    }
  );
}

function wOmmlFraction(
  numerator: string,
  denominator: string,
  italic = false
): string {
  const sty = italic ? 'i' : 'p';
  const rPr = `<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math" w:cs="Cambria"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>`;
  return `<m:oMath><m:f><m:fPr><m:ctrlPr>${rPr}</m:ctrlPr></m:fPr><m:num><m:r><m:rPr><m:sty m:val="${sty}"/></m:rPr>${rPr}<m:t xml:space="preserve">${xmlEscape(
    numerator
  )}</m:t></m:r></m:num><m:den><m:r><m:rPr><m:sty m:val="${sty}"/></m:rPr>${rPr}<m:t xml:space="preserve">${xmlEscape(
    denominator
  )}</m:t></m:r></m:den></m:f></m:oMath>`;
}

function wFormulaBox(
  runsAndMathXml: string,
  align: 'left' | 'center' = 'left'
): string {
  const boxWidth = 7600;
  const redBorders = `<w:tblBorders><w:top w:val="single" w:sz="16" w:space="0" w:color="${FORMULA_BORDER_HEX}"/><w:left w:val="single" w:sz="16" w:space="0" w:color="${FORMULA_BORDER_HEX}"/><w:bottom w:val="single" w:sz="16" w:space="0" w:color="${FORMULA_BORDER_HEX}"/><w:right w:val="single" w:sz="16" w:space="0" w:color="${FORMULA_BORDER_HEX}"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>`;
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="${boxWidth}" w:type="dxa"/><w:tblInd w:w="${LIST_INDENT_LEFT}" w:type="dxa"/>${redBorders}</w:tblPr><w:tblGrid><w:gridCol w:w="${boxWidth}"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${boxWidth}" w:type="dxa"/><w:tcMar><w:top w:w="110" w:type="dxa"/><w:bottom w:w="110" w:type="dxa"/><w:left w:w="220" w:type="dxa"/><w:right w:w="220" w:type="dxa"/></w:tcMar><w:vAlign w:val="center"/></w:tcPr>${wPara(
      runsAndMathXml,
      { align, spaceBefore: 0, spaceAfter: 0, line: 260 }
    )}</w:tc></w:tr></w:tbl>` + wPara('', { spaceBefore: 0, spaceAfter: 100, line: 240 })
  );
}

function wTocEntry(
  item: LkjTocItem
): string {
  const pageXml = item.tocTarget
    ? wPageRefField(tocBookmarkName(item.tocTarget), item.page, {
        bold: Boolean(item.isMain && !item.prefix),
        size: 24,
      })
    : wRun(item.page, { bold: Boolean(item.isMain && !item.prefix), size: 24 });

  if (item.prefix) {
    // Use a 2-column borderless table so the dot leader NEVER appears between prefix ("Gambar 1. 1") and title.
    const colPrefix = 1520;
    const colBody = USABLE_W - colPrefix;
    const noBorders =
      '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>';
    const zeroMar =
      '<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar>';
    return `<w:tbl><w:tblPr><w:tblW w:w="${USABLE_W}" w:type="dxa"/>${noBorders}${zeroMar}</w:tblPr><w:tblGrid><w:gridCol w:w="${colPrefix}"/><w:gridCol w:w="${colBody}"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${colPrefix}" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>${wPara(
      wRun(item.prefix, { size: 24 }),
      { align: 'left', spaceAfter: 0, line: 340 }
    )}</w:tc><w:tc><w:tcPr><w:tcW w:w="${colBody}" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>${wPara(
      `${wRun(`${item.title} `, { size: 24 })}${wTab(24)}${pageXml}`,
      {
        align: 'left',
        tabRightDotPos: colBody,
        spaceAfter: 0,
        line: 340,
      }
    )}</w:tc></w:tr></w:tbl>`;
  }

  return wPara(
    `${wRun(`${item.title} `, { bold: item.isMain, size: 24 })}${wTab(
      24
    )}${pageXml}`,
    {
      align: 'left',
      indentLeft: item.isMain ? 0 : 426,
      tabRightDotPos: USABLE_W,
      spaceAfter: 60,
      line: 320,
    }
  );
}

function wDrawing(
  rId: string,
  docId: number,
  name: string,
  cx: number,
  cy: number
): string {
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${docId}" name="${xmlEscape(
    name
  )}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${docId}" name="${xmlEscape(
    name
  )}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}

const SOLID_BORDERS =
  '<w:tblBorders><w:top w:val="single" w:sz="6" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="6" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="6" w:space="0" w:color="000000"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tblBorders>';
const BORDERLESS =
  '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>';
const CELL_PAD =
  '<w:tcMar><w:top w:w="70" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tcMar>';

function wCell(
  content: string,
  width: number,
  opts?: {
    shade?: string;
    span?: number;
    vAlign?: 'top' | 'center';
    vMerge?: 'restart' | 'continue';
  }
): string {
  const span = opts?.span ? `<w:gridSpan w:val="${opts.span}"/>` : '';
  const shd = opts?.shade
    ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.shade}"/>`
    : '';
  const va = opts?.vAlign ? `<w:vAlign w:val="${opts.vAlign}"/>` : '';
  const vm =
    opts?.vMerge === 'restart'
      ? '<w:vMerge w:val="restart"/>'
      : opts?.vMerge === 'continue'
      ? '<w:vMerge/>'
      : '';
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${span}${vm}${shd}${CELL_PAD}${va}</w:tcPr>${content}</w:tc>`;
}

function buildNarrativeListDocx(items: string[]): string {
  const safeItems = items.length > 0 ? items : ['Tidak ada'];
  return safeItems.map((line, i) => wListItemPara(`${i + 1}.`, line)).join('');
}

/**
 * Membangun tabel tanda tangan terstruktur 3 baris (Jabatan, Ruang Anchor TTE, Nama & NIP)
 * sehingga nama pada kolom kiri dan kanan dijamin 100% sejajar horizontal meskipun
 * panjang baris nama jabatan berbeda.
 */
function buildAlignedTwoColSigDocx(
  model: DokumenLkjModel,
  width: number,
  includeLeftParty: boolean
): string {
  const half = Math.floor(width / 2);
  const rightW = width - half;
  const jabTitle = model.pihakPertama.jabatan;
  const sigAlign: 'left' | 'center' =
    model.ttdAlign === 'left' ? 'left' : 'center';
  const sigCellMar =
    sigAlign === 'left'
      ? '<w:tcMar><w:left w:w="180" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar>'
      : '';

  // Baris 1: Tanggal/Mengetahui & Jabatan
  const leftHeadXml = includeLeftParty
    ? `${wPara(wRun('Mengetahui,', { size: 24 }), {
        align: sigAlign,
        keepNext: true,
        spaceAfter: 20,
        line: 260,
      })}${wPara(wRun(model.pihakKedua.jabatan, { bold: true, size: 24 }), {
        align: sigAlign,
        keepNext: true,
        spaceAfter: 0,
        line: 260,
      })}`
    : wPara('', { align: sigAlign, keepNext: true, spaceAfter: 0, line: 240 });

  const rightHeadXml = `${wPara(
    wRun(`${model.kota}, ${model.tanggalFormatted}`, { size: 24 }),
    { align: sigAlign, keepNext: true, spaceAfter: 20, line: 260 }
  )}${wPara(wRun(jabTitle, { bold: true, size: 24 }), {
    align: sigAlign,
    keepNext: true,
    spaceAfter: 0,
    line: 260,
  })}`;

  // Baris 2: Ruang khusus Anchor TTE (tinggi minimal 1800 dxa ~ 3.2 cm agar tidak menimpa teks)
  const leftAnchorXml = wPara(
    includeLeftParty && model.includeAnchor
      ? wRun(model.anchorPihakKedua, { size: 22 })
      : wRun('', { size: 22 }),
    { align: sigAlign, keepNext: true, spaceBefore: 0, spaceAfter: 0, line: 240 }
  );
  const rightAnchorXml = wPara(
    model.includeAnchor
      ? wRun(model.anchorPihakPertama, { size: 22 })
      : wRun('', { size: 22 }),
    { align: sigAlign, keepNext: true, spaceBefore: 0, spaceAfter: 0, line: 240 }
  );

  // Baris 3: Nama Lengkap (sejajar penuh kiri-kanan) + Pangkat/NIP
  const leftNameXml = includeLeftParty
    ? `${wPara(
        wRun(model.pihakKedua.nama, {
          bold: true,
          underline: true,
          size: 24,
        }),
        { align: sigAlign, spaceAfter: 20, line: 260 }
      )}${
        !model.pihakKedua.isWaliKota && model.pihakKedua.nip
          ? wPara(wRun(`NIP. ${model.pihakKedua.nip}`, { size: 22 }), {
              align: sigAlign,
              spaceAfter: 0,
              line: 240,
            })
          : ''
      }`
    : wPara('', { align: sigAlign, spaceAfter: 0, line: 240 });

  const rightNameXml = `${wPara(
    wRun(model.pihakPertama.nama, {
      bold: true,
      underline: true,
      size: 24,
    }),
    { align: sigAlign, spaceAfter: 20, line: 260 }
  )}${
    !includeLeftParty && model.pihakPertama.pangkatGolongan
      ? wPara(wRun(model.pihakPertama.pangkatGolongan, { size: 22 }), {
          align: sigAlign,
          spaceAfter: 20,
          line: 240,
        })
      : ''
  }${
    model.pihakPertama.nip
      ? wPara(wRun(`NIP. ${model.pihakPertama.nip}`, { size: 22 }), {
          align: sigAlign,
          spaceAfter: 0,
          line: 240,
        })
      : ''
  }`;

  return `<w:tbl><w:tblPr><w:tblW w:w="${width}" w:type="dxa"/>${BORDERLESS}</w:tblPr><w:tblGrid><w:gridCol w:w="${half}"/><w:gridCol w:w="${rightW}"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${half}" w:type="dxa"/>${sigCellMar}<w:vAlign w:val="top"/></w:tcPr>${leftHeadXml}</w:tc><w:tc><w:tcPr><w:tcW w:w="${rightW}" w:type="dxa"/>${sigCellMar}<w:vAlign w:val="top"/></w:tcPr>${rightHeadXml}</w:tc></w:tr><w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${TTE_ROW_HEIGHT_DXA}" w:hRule="atLeast"/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${half}" w:type="dxa"/>${sigCellMar}<w:vAlign w:val="center"/></w:tcPr>${leftAnchorXml}</w:tc><w:tc><w:tcPr><w:tcW w:w="${rightW}" w:type="dxa"/>${sigCellMar}<w:vAlign w:val="center"/></w:tcPr>${rightAnchorXml}</w:tc></w:tr><w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${half}" w:type="dxa"/>${sigCellMar}<w:vAlign w:val="top"/></w:tcPr>${leftNameXml}</w:tc><w:tc><w:tcPr><w:tcW w:w="${rightW}" w:type="dxa"/>${sigCellMar}<w:vAlign w:val="top"/></w:tcPr>${rightNameXml}</w:tc></w:tr></w:tbl>`;
}

function buildFooterXml(
  model: DokumenLkjModel,
  samplePageNum: string
): string {
  const jabTitle = model.pihakPertama.jabatan;
  const colPage = 920;
  const colInfo = USABLE_W - colPage; // 8378 dxa
  const pageFieldRuns = [
    `<w:r><w:rPr><w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/><w:b/><w:color w:val="FFFFFF"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r>`,
    `<w:r><w:rPr><w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/><w:b/><w:color w:val="FFFFFF"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:instrText xml:space="preserve"> PAGE \\* MERGEFORMAT </w:instrText></w:r>`,
    `<w:r><w:rPr><w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/><w:b/><w:color w:val="FFFFFF"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r>`,
    `<w:r><w:rPr><w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/><w:b/><w:color w:val="FFFFFF"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:t>${xmlEscape(samplePageNum)}</w:t></w:r>`,
    `<w:r><w:rPr><w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/><w:b/><w:color w:val="FFFFFF"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>`,
  ].join('');

  const infoRuns = [
    wRun(`Laporan Kinerja ${model.periodeLabel} ${jabTitle} `, {
      italic: true,
      size: 18,
    }),
    wRun('| ', { size: 18 }),
    wRun(`${model.unitKerja.toUpperCase()}, ${model.year}`, {
      bold: true,
      size: 18,
    }),
  ].join('');

  // Paragraf kosong minimal wajib sesudah <w:tbl> di dalam <w:ftr> sesuai standar OOXML
  // agar posisi footer menempel presisi di batas bawah kertas pada Word / WPS / LibreOffice
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:tbl>
    <w:tblPr>
      <w:tblW w:w="${USABLE_W}" w:type="dxa"/>
      ${BORDERLESS}
    </w:tblPr>
    <w:tblGrid>
      <w:gridCol w:w="${colPage}"/>
      <w:gridCol w:w="${colInfo}"/>
    </w:tblGrid>
    <w:tr>
      <w:tc>
        <w:tcPr>
          <w:tcW w:w="${colPage}" w:type="dxa"/>
          <w:tcBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="${BAB_ACCENT_HEX}"/></w:tcBorders>
          <w:shd w:val="clear" w:color="auto" w:fill="${BAB_ACCENT_HEX}"/>
          <w:tcMar><w:top w:w="60" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tcMar>
          <w:vAlign w:val="center"/>
        </w:tcPr>
        <w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>${pageFieldRuns}</w:p>
      </w:tc>
      <w:tc>
        <w:tcPr>
          <w:tcW w:w="${colInfo}" w:type="dxa"/>
          <w:tcBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="52525B"/></w:tcBorders>
          <w:tcMar><w:top w:w="60" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tcMar>
          <w:vAlign w:val="center"/>
        </w:tcPr>
        <w:p><w:pPr><w:jc w:val="left"/><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>${infoRuns}</w:p>
      </w:tc>
    </w:tr>
  </w:tbl>
  <w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>
</w:ftr>`;
}

export interface LkjDocxAssets {
  coverLinesPngBytes?: Uint8Array | null;
  strukturPngBytes?: Uint8Array | null;
  tocPageOverrides?: Record<string, string>;
}

export interface LkjTocItem {
  prefix?: string;
  title: string;
  page: string;
  isMain?: boolean;
  tocTarget?: string;
}

export function buildLkjFrontMatterLists(
  model: DokumenLkjModel,
  pageOverrides?: Record<string, string>
): {
  daftarIsi: LkjTocItem[];
  daftarTabel: LkjTocItem[];
  daftarGambar: LkjTocItem[];
} {
  const jabTitle = model.pihakPertama.jabatan;
  const bab1SubA = model.isStruktural
    ? 'A. Tugas Pokok dan Fungsi Jabatan'
    : 'A. Tugas Pokok';
  const pkLabel = model.pkPhrase;
  const pg = (target: string, fallback: string) =>
    (pageOverrides && pageOverrides[target]) || fallback;

  const daftarIsi: LkjTocItem[] = [
    {
      title: 'KATA PENGANTAR',
      page: pg('kata-pengantar', 'i'),
      isMain: true,
      tocTarget: 'kata-pengantar',
    },
    {
      title: 'DAFTAR ISI',
      page: pg('daftar-isi', 'ii'),
      isMain: true,
      tocTarget: 'daftar-isi',
    },
    {
      title: 'DAFTAR TABEL',
      page: pg('daftar-tabel', 'iii'),
      isMain: true,
      tocTarget: 'daftar-tabel',
    },
    {
      title: 'DAFTAR GAMBAR',
      page: pg('daftar-gambar', 'iv'),
      isMain: true,
      tocTarget: 'daftar-gambar',
    },
    {
      title: 'BAB I PENDAHULUAN',
      page: pg('bab1', '1'),
      isMain: true,
      tocTarget: 'bab1',
    },
    {
      title: bab1SubA,
      page: pg('bab1-a', '1'),
      isMain: false,
      tocTarget: 'bab1-a',
    },
    {
      title: 'B. Struktur Jabatan',
      page: pg('bab1-b', '1'),
      isMain: false,
      tocTarget: 'bab1-b',
    },
    {
      title: 'BAB II AKUNTABILITAS KINERJA JABATAN',
      page: pg('bab2', '2'),
      isMain: true,
      tocTarget: 'bab2',
    },
    {
      title: `A. ${pkLabel}`,
      page: pg('bab2-a', '2'),
      isMain: false,
      tocTarget: 'bab2-a',
    },
    {
      title: 'B. Capaian Kinerja',
      page: pg('bab2-b', '3'),
      isMain: false,
      tocTarget: 'bab2-b',
    },
    ...(model.isStruktural
      ? [
          {
            title: 'C. Capaian Anggaran',
            page: pg('bab2-c', '4'),
            isMain: false,
            tocTarget: 'bab2-c',
          },
        ]
      : []),
    {
      title: 'BAB III PENUTUP',
      page: pg('bab3', model.isStruktural ? '5' : '4'),
      isMain: true,
      tocTarget: 'bab3',
    },
    {
      title: 'A. Kesimpulan',
      page: pg('bab3-a', model.isStruktural ? '5' : '4'),
      isMain: false,
      tocTarget: 'bab3-a',
    },
    {
      title: 'B. Rekomendasi',
      page: pg('bab3-b', model.isStruktural ? '5' : '4'),
      isMain: false,
      tocTarget: 'bab3-b',
    },
  ];

  const daftarTabel: LkjTocItem[] = [
    {
      prefix: 'Tabel 2. 1',
      title: `${pkLabel} ${jabTitle} Tahun ${model.year}`,
      page: pg('tbl-2-1', '2'),
      tocTarget: 'tbl-2-1',
    },
    {
      prefix: 'Tabel 2. 2',
      title: 'Pengukuran dengan Skala Ordinal',
      page: pg('tbl-2-2', '3'),
      tocTarget: 'tbl-2-2',
    },
    {
      prefix: 'Tabel 2. 3',
      title: `Pengukuran Kinerja ${jabTitle} ${model.periodeLabel} Tahun ${model.year}`,
      page: pg('tbl-2-3', '3'),
      tocTarget: 'tbl-2-3',
    },
    ...(model.isStruktural
      ? [
          {
            prefix: 'Tabel 2. 4',
            title: `Pagu Anggaran dan Realisasi Belanja Langsung Tahun Anggaran ${model.year}`,
            page: pg('tbl-2-4', '4'),
            tocTarget: 'tbl-2-4',
          },
        ]
      : []),
  ];

  const daftarGambar: LkjTocItem[] = [
    {
      prefix: 'Gambar 1. 1',
      title: `Struktur Organisasi Jabatan ${jabTitle}`,
      page: pg('gbr-1-1', '1'),
      tocTarget: 'gbr-1-1',
    },
  ];

  return { daftarIsi, daftarTabel, daftarGambar };
}

export function generateDokumenLkjDocxBytes(
  model: DokumenLkjModel,
  assets?: LkjDocxAssets
): Uint8Array {
  const hasCoverLines = Boolean(
    assets?.coverLinesPngBytes && assets.coverLinesPngBytes.length > 0
  );
  const hasStruktur = Boolean(
    assets?.strukturPngBytes && assets.strukturPngBytes.length > 0
  );

  const W = USABLE_W;
  const jabTitle = model.pihakPertama.jabatan;
  const pkLabel = model.pkPhrase;
  const pkSentenceStart =
    model.tahapan === 'Perubahan'
      ? 'Perjanjian kinerja perubahan'
      : 'Perjanjian kinerja';
  const bab1TitleOnly = model.isStruktural
    ? 'Tugas Pokok dan Fungsi Jabatan'
    : 'Tugas Pokok';
  const { daftarIsi, daftarTabel, daftarGambar } = buildLkjFrontMatterLists(
    model,
    assets?.tocPageOverrides
  );
  let nextBookmarkId = 1;
  const mkBm = (tocTarget: string) => ({
    id: nextBookmarkId++,
    name: tocBookmarkName(tocTarget),
  });

  // Keep footer at 567 dxa (1.0 cm) from paper bottom inside the 3.0 cm bottom margin.
  const pgSzMarXml = `<w:pgSz w:w="${PG_W}" w:h="${PG_H}" w:code="9"/><w:pgMar w:top="${MAR_TB}" w:right="${MAR_LR}" w:bottom="${MAR_TB}" w:left="${MAR_LR}" w:header="709" w:footer="567" w:gutter="0"/>`;
  const sectCoverXml = `<w:sectPr>${pgSzMarXml}</w:sectPr>`;
  const sectFrontXml = `<w:sectPr><w:footerReference w:type="default" r:id="rIdFooterRoman"/>${pgSzMarXml}<w:pgNumType w:fmt="lowerRoman" w:start="1"/></w:sectPr>`;
  const sectBodyXml = `<w:sectPr><w:footerReference w:type="default" r:id="rIdFooterArabic"/>${pgSzMarXml}<w:pgNumType w:fmt="decimal" w:start="1"/></w:sectPr>`;

  const [coverLineOpd, coverLineKota, coverLineTahun] = model.coverBottomLines;
  const coverNoBorders =
    '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>';
  const coverZeroMar =
    '<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar>';
  const coverXml = [
    `<w:tbl><w:tblPr><w:tblW w:w="${USABLE_W}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${coverNoBorders}${coverZeroMar}</w:tblPr><w:tblGrid><w:gridCol w:w="${USABLE_W}"/></w:tblGrid>`,
    // Row 1: Top Title
    `<w:tr><w:trPr><w:trHeight w:val="1800" w:hRule="atLeast"/><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${USABLE_W}" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>${[
      wPara(
        wRun(
          model.periode === 'tahunan'
            ? `LAPORAN KINERJA TAHUN ${model.year}`
            : `LAPORAN KINERJA ${model.periodeUpperTitle} TAHUN ${model.year}`,
          { bold: true, size: 28 }
        ),
        { align: 'center', spaceBefore: 0, spaceAfter: 160, line: 280 }
      ),
      wPara(wRun(jabTitle.toUpperCase(), { bold: true, size: 28 }), {
        align: 'center',
        spaceBefore: 0,
        spaceAfter: 0,
        line: 280,
      }),
    ].join('')}</w:tc></w:tr>`,
    // Row 2: Centered 3 Vertical Lines (matches PDF 115mm height)
    `<w:tr><w:trPr><w:trHeight w:val="9200" w:hRule="atLeast"/><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${USABLE_W}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>${
      hasCoverLines
        ? wPara(
            wDrawing('rIdCoverLines', 1, 'Garis Cover LKj', 870000, 4140000),
            {
              align: 'center',
              spaceBefore: 0,
              spaceAfter: 0,
              line: 240,
            }
          )
        : wPara('', { spaceBefore: 0, spaceAfter: 0, line: 240 })
    }</w:tc></w:tr>`,
    // Row 3: Bottom 3 Lines anchored at bottom margin
    `<w:tr><w:trPr><w:trHeight w:val="1800" w:hRule="atLeast"/><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${USABLE_W}" w:type="dxa"/><w:vAlign w:val="bottom"/></w:tcPr>${[
      // 11pt (sz=22) keeps the 54-char OPD name on one single line across A4 margins.
      wPara(wRun(coverLineOpd, { bold: true, size: 22 }), {
        align: 'center',
        spaceBefore: 0,
        spaceAfter: 160,
        line: 260,
      }),
      wPara(wRun(coverLineKota, { bold: true, size: 24 }), {
        align: 'center',
        spaceBefore: 0,
        spaceAfter: 160,
        line: 260,
      }),
      wPara(wRun(coverLineTahun, { bold: true, size: 24 }), {
        align: 'center',
        spaceBefore: 0,
        spaceAfter: 0,
        line: 260,
      }),
    ].join('')}</w:tc></w:tr></w:tbl>`,
    wPara('', {
      spaceBefore: 0,
      spaceAfter: 0,
      line: 20,
      sectPrXml: sectCoverXml,
    }),
  ].join('');

  const kataPengantarXml = [
    wPara(wRun('KATA PENGANTAR', { bold: true, size: 32 }), {
      styleId: 'Heading1',
      outlineLvl: 0,
      align: 'center',
      spaceAfter: 240,
      line: 280,
      bookmark: mkBm('kata-pengantar'),
    }),
    wBodyPara(
      wRun(
        `Puji syukur kami panjatkan ke hadirat Allah SWT karena atas limpahan rahmat dan karunia-Nya maka Laporan Kinerja (LKj) ${jabTitle} ${model.periodeLabel} Tahun ${model.year} dapat diselesaikan tepat waktu. Laporan Kinerja (LKj) sebagai bagian dari Sistem Akuntabilitas Kinerja Instansi Pemerintah (SAKIP) merupakan salah satu cara untuk mewujudkan tata kepemerintahan yang baik (good governance), mendorong peningkatan pelayanan publik dan mencegah praktik Korupsi, Kolusi, dan Nepotisme (KKN). Hal ini sekaligus bentuk laporan akuntabilitas kepada masyarakat umumnya dan Aparatur Sipil Negara pada khususnya bahwa ${jabTitle} mempunyai komitmen dan tekad yang kuat untuk melaksanakan kinerja organisasi yang berorientasi pada hasil yang berupa output maupun outcomes.`,
        { size: 24 }
      ),
      { inSubSection: false, spaceAfter: 120 }
    ),
    wBodyPara(
      wRun(
        `Di sisi yang lain laporan ini juga disusun untuk memberikan gambaran tentang tingkat keberhasilan capaian kinerja secara berkala dalam pelaksanaan tugas pokok, fungsi, dan kewenangan di dalam pengelolaan manajemen kinerja sebagai bentuk pertanggungjawaban kinerja. Sebagai media akuntabilitas kinerja, melalui laporan ini dapat diketahui tingkat efektivitas dan efisiensi kinerja ${jabTitle} melalui pelaksanaan tugas dengan mendasarkan pada ${pkLabel} Tahun ${model.year} yang telah ditetapkan.`,
        { size: 24 }
      ),
      { inSubSection: false, spaceAfter: 280 }
    ),
    buildAlignedTwoColSigDocx(model, W, false),
  ].join('');

  // Halaman ii: DAFTAR ISI (Word native TOC field based on Heading 1-2)
  const daftarIsiXml = [
    wPara(wRun('DAFTAR ISI', { bold: true, size: 32 }), {
      styleId: 'Heading1',
      outlineLvl: 0,
      align: 'center',
      pageBreakBefore: true,
      spaceAfter: 260,
      line: 280,
      bookmark: mkBm('daftar-isi'),
    }),
    wTocFieldBlock(
      'TOC \\o "1-2" \\h \\z \\u',
      daftarIsi.map((item) => wTocEntry(item)).join('')
    ),
  ].join('');

  // Halaman iii: DAFTAR TABEL (Word native TOC field based on Tabel caption sequence)
  const daftarTabelXml = [
    wPara(wRun('DAFTAR TABEL', { bold: true, size: 32 }), {
      styleId: 'Heading1',
      outlineLvl: 0,
      align: 'center',
      pageBreakBefore: true,
      spaceAfter: 260,
      line: 280,
      bookmark: mkBm('daftar-tabel'),
    }),
    wTocFieldBlock(
      'TOC \\h \\z \\c "Tabel"',
      daftarTabel.map((item) => wTocEntry(item)).join('')
    ),
  ].join('');

  // Halaman iv: DAFTAR GAMBAR (Word native TOC field based on Gambar caption sequence)
  const daftarGambarXml = [
    wPara(wRun('DAFTAR GAMBAR', { bold: true, size: 32 }), {
      styleId: 'Heading1',
      outlineLvl: 0,
      align: 'center',
      pageBreakBefore: true,
      spaceAfter: 260,
      line: 280,
      bookmark: mkBm('daftar-gambar'),
    }),
    wTocFieldBlock(
      'TOC \\h \\z \\c "Gambar"',
      daftarGambar.map((item) => wTocEntry(item)).join('')
    ),
    wPara('', { spaceAfter: 0, line: 240, sectPrXml: sectFrontXml }),
  ].join('');

  const imgW = 5300000;
  const imgH = Math.round(
    (imgW * model.strukturSvgHeight) / Math.max(1, model.strukturSvgWidth)
  );

  const tupoksiParas = parseTupoksiBlocks(model.tugasPokokFungsi)
    .map((blk) =>
      blk.kind === 'numbered'
        ? wListItemPara(blk.num, blk.text)
        : wBodyPara(wRun(blk.text, { size: 24 }))
    )
    .join('');

  const bab1Xml = [
    wBabHeading('BAB I', 'PENDAHULUAN', false, mkBm('bab1')),
    wSubHeading('A.', bab1TitleOnly, 0, mkBm('bab1-a')),
    tupoksiParas,
    wSubHeading('B.', 'Struktur Jabatan', 180, mkBm('bab1-b')),
    wBodyPara(
      wRun(
        `Struktur organisasi jabatan ${jabTitle}, sebagaimana Gambar 1.1 di bawah ini:`,
        { size: 24 }
      ),
      { spaceAfter: 120 }
    ),
    wCaptionPara('Gambar', 1, 1, `Struktur Organisasi Jabatan ${jabTitle}`, {
      spaceAfter: 120,
      bookmark: mkBm('gbr-1-1'),
    }),
    hasStruktur
      ? wPara(
          wDrawing('rIdStruktur', 2, 'Struktur Organisasi Jabatan', imgW, imgH),
          { align: 'center', spaceAfter: 160, line: 240 }
        )
      : wPara(
          wRun(
            model.strukturChart.chain
              .map((n) => `${n.jabatan} (${n.nama})`)
              .join(' -> '),
            { italic: true, size: 22 }
          ),
          { align: 'center', spaceAfter: 160, line: 260 }
        ),
  ].join('');

  // Tabel 2.1 uses 5 columns (sum = 9298 dxa); KETERANGAN is filled only for Pohon Kinerja items.
  const t21Cols = [480, 2120, 2398, 1200, 3100];
  const t21Rows: string[] = [
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${[
      wCell(wPara(wRun('NO.', { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t21Cols[0], { shade: 'E5E7EB', vAlign: 'center' }),
      wCell(wPara(wRun(model.pkModel.sasaranColumnHeader, { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t21Cols[1], { shade: 'E5E7EB', vAlign: 'center' }),
      wCell(wPara(wRun('INDIKATOR KINERJA', { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t21Cols[2], { shade: 'E5E7EB', vAlign: 'center' }),
      wCell(wPara(wRun('TARGET', { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t21Cols[3], { shade: 'E5E7EB', vAlign: 'center' }),
      wCell(wPara(wRun('KETERANGAN', { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t21Cols[4], { shade: 'E5E7EB', vAlign: 'center' }),
    ].join('')}</w:tr>`,
  ];

  model.pkModel.sections.forEach((sec) => {
    if (sec.sectionTitle) {
      t21Rows.push(
        `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wCell(
          wPara(wRun(sec.sectionTitle, { bold: true, size: 19 }), {
            spaceAfter: 0,
            line: 240,
          }),
          W,
          { shade: 'F3F4F6', span: 5 }
        )}</w:tr>`
      );
    }
    sec.groups.forEach((grp) => {
      grp.items.forEach((it, idx) => {
        const isFirst = idx === 0;
        const vm =
          grp.items.length > 1
            ? isFirst
              ? 'restart'
              : 'continue'
            : undefined;

        const ketXml = it.hideKeterangan
          ? wPara('', { spaceAfter: 0, line: 240 })
          : [
              wPara(
                wRun('Formulasi: ', { bold: true, size: 18 }) +
                  wMultilineRuns(it.formulasi, { size: 18 }),
                { spaceAfter: 30, line: 240 }
              ),
              wPara(
                wRun('Tipe capaian: ', { bold: true, size: 18 }) +
                  wRun(it.tipeCapaian, { size: 18 }),
                { spaceAfter: 30, line: 240 }
              ),
              wPara(
                wRun('Sumber data: ', { bold: true, size: 18 }) +
                  wRun(it.sumberData, { size: 18 }),
                { spaceAfter: 0, line: 240 }
              ),
            ].join('');

        t21Rows.push(
          `<w:tr><w:trPr><w:cantSplit/></w:trPr>${[
            wCell(
              wPara(isFirst ? wRun(`${grp.no}`, { size: 19 }) : '', {
                align: 'center',
                spaceAfter: 0,
                line: 240,
              }),
              t21Cols[0],
              { vMerge: vm }
            ),
            wCell(
              wPara(isFirst ? wRun(grp.sasaranLabel, { size: 19 }) : '', {
                spaceAfter: 0,
                line: 240,
              }),
              t21Cols[1],
              { vMerge: vm }
            ),
            wCell(
              wPara(wRun(it.indikator, { size: 19 }), {
                spaceAfter: 0,
                line: 240,
              }),
              t21Cols[2]
            ),
            wCell(
              wPara(wRun(it.targetDisplay, { size: 19 }), {
                align: 'center',
                spaceAfter: 0,
                line: 240,
              }),
              t21Cols[3]
            ),
            wCell(ketXml, t21Cols[4]),
          ].join('')}</w:tr>`
        );
      });
    });
  });

  const table21Xml = `<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/>${SOLID_BORDERS}</w:tblPr><w:tblGrid>${t21Cols
    .map((c) => `<w:gridCol w:w="${c}"/>`)
    .join('')}</w:tblGrid>${t21Rows.join('')}</w:tbl>`;

  // Tabel 2.2: sum = 9298
  const t22Cols = [3200, 6098];
  const table22Xml = `<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/>${SOLID_BORDERS}</w:tblPr><w:tblGrid><w:gridCol w:w="${t22Cols[0]}"/><w:gridCol w:w="${t22Cols[1]}"/></w:tblGrid><w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${wCell(
    wPara(wRun('Skala Ordinal', { bold: true, size: 20 }), { align: 'center', spaceAfter: 0, line: 240 }),
    t22Cols[0],
    { shade: 'E5E7EB' }
  )}${wCell(
    wPara(wRun('Predikat / Kategori', { bold: true, size: 20 }), { align: 'center', spaceAfter: 0, line: 240 }),
    t22Cols[1],
    { shade: 'E5E7EB' }
  )}</w:tr>${SKALA_ORDINAL_ROWS.map(
    (r) =>
      `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wCell(
        wPara(wRun(r.skala, { size: 20 }), { align: 'center', spaceAfter: 0, line: 240 }),
        t22Cols[0]
      )}${wCell(
        wPara(wRun(r.predikat, { size: 20 }), { spaceAfter: 0, line: 240 }),
        t22Cols[1]
      )}</w:tr>`
  ).join('')}</w:tbl>`;

  // Tabel 2.3: sum = 9298
  const t23Cols = [500, 2180, 2418, 1050, 1080, 1080, 990];
  const t23Rows: string[] = [
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${[
      wCell(wPara(wRun('No.', { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t23Cols[0], { shade: 'E5E7EB', vAlign: 'center' }),
      wCell(wPara(wRun(model.sasaranColumnHeader, { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t23Cols[1], { shade: 'E5E7EB', vAlign: 'center' }),
      wCell(wPara(wRun('Indikator Kinerja', { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t23Cols[2], { shade: 'E5E7EB', vAlign: 'center' }),
      wCell(wPara(wRun('Target Tahunan', { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t23Cols[3], { shade: 'E5E7EB', vAlign: 'center' }),
      wCell(wPara(wRun(`Target ${model.periodeShortCol}`, { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t23Cols[4], { shade: 'E5E7EB', vAlign: 'center' }),
      wCell(wPara(wRun(`Realisasi ${model.periodeShortCol}`, { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t23Cols[5], { shade: 'E5E7EB', vAlign: 'center' }),
      wCell(wPara(wRun('% Capaian', { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t23Cols[6], { shade: 'E5E7EB', vAlign: 'center' }),
    ].join('')}</w:tr>`,
  ];
  model.measurementSections.forEach((sec) => {
    t23Rows.push(
      `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wCell(wPara(wRun(sec.sectionLabel, { bold: true, size: 19 }), { spaceAfter: 0, line: 240 }), W, { shade: 'F3F4F6', span: 7 })}</w:tr>`
    );
    sec.rows.forEach((r) => {
      const vm =
        r.groupSize > 1
          ? 'restart'
          : r.groupSize === 0
          ? 'continue'
          : undefined;
      const showFirst = r.groupSize !== 0;
      t23Rows.push(
        `<w:tr><w:trPr><w:cantSplit/></w:trPr>${[
          wCell(
            wPara(showFirst ? wRun(`${r.no}`, { size: 19 }) : '', {
              align: 'center',
              spaceAfter: 0,
              line: 240,
            }),
            t23Cols[0],
            { vMerge: vm }
          ),
          wCell(
            wPara(showFirst ? wRun(r.sasaran, { size: 19 }) : '', {
              spaceAfter: 0,
              line: 240,
            }),
            t23Cols[1],
            { vMerge: vm }
          ),
          wCell(wPara(wRun(r.indikator, { size: 19 }), { spaceAfter: 0, line: 240 }), t23Cols[2]),
          wCell(wPara(wRun(r.targetTahunanDisplay, { size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t23Cols[3]),
          wCell(wPara(wRun(r.targetPeriodeDisplay, { size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t23Cols[4]),
          wCell(wPara(wRun(r.realisasiPeriodeDisplay, { size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t23Cols[5]),
          wCell(
            wPara(
              wRun(
                r.isZeroTargetWithRealisasi
                  ? 'Belum dapat dihitung'
                  : formatPct(r.capaianPercent),
                { bold: true, size: r.isZeroTargetWithRealisasi ? 16 : 19 }
              ),
              { align: 'center', spaceAfter: 0, line: 240 }
            ),
            t23Cols[6]
          ),
        ].join('')}</w:tr>`
      );
    });
  });
  const kinerjaTotalCellText = model.kinerjaBelumDapatDihitung
    ? model.rataRataCapaianKinerja === 0
      ? '0% (Belum dapat dihitung)'
      : 'Belum dapat dihitung'
    : formatPct(model.rataRataCapaianKinerja);
  t23Rows.push(
    `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wCell(
      wPara(wRun('Rata-rata Capaian', { bold: true, size: 19 }), { align: 'right', spaceAfter: 0, line: 240 }),
      W - t23Cols[6],
      { shade: 'E5E7EB', span: 6 }
    )}${wCell(
      wPara(
        wRun(kinerjaTotalCellText, {
          bold: true,
          size: model.kinerjaBelumDapatDihitung ? 16 : 19,
        }),
        { align: 'center', spaceAfter: 0, line: 240 }
      ),
      t23Cols[6],
      { shade: 'E5E7EB' }
    )}</w:tr>`
  );
  const table23Xml = `<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/>${SOLID_BORDERS}</w:tblPr><w:tblGrid>${t23Cols
    .map((c) => `<w:gridCol w:w="${c}"/>`)
    .join('')}</w:tblGrid>${t23Rows.join('')}</w:tbl>`;

  // Tabel 2.4 Capaian Anggaran (Khusus Struktural): sum = 9298
  let subBabCXml = '';
  if (model.isStruktural) {
    const t24Cols = [500, 3318, 1470, 1470, 1470, 1070];
    const t24Rows: string[] = [
      `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${[
        wCell(wPara(wRun('No', { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t24Cols[0], { shade: 'E5E7EB', vAlign: 'center' }),
        wCell(wPara(wRun(model.budgetColumnHeader, { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t24Cols[1], { shade: 'E5E7EB', vAlign: 'center' }),
        wCell(wPara(wRun('Pagu Anggaran Tahunan (Rp)', { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t24Cols[2], { shade: 'E5E7EB', vAlign: 'center' }),
        wCell(wPara(wRun(`Target ${model.periodeShortCol} (Rp)`, { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t24Cols[3], { shade: 'E5E7EB', vAlign: 'center' }),
        wCell(wPara(wRun(`Realisasi ${model.periodeShortCol} (Rp)`, { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t24Cols[4], { shade: 'E5E7EB', vAlign: 'center' }),
        wCell(wPara(wRun('% Capaian', { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t24Cols[5], { shade: 'E5E7EB', vAlign: 'center' }),
      ].join('')}</w:tr>`,
      ...model.budgetRows.map(
        (b) =>
          `<w:tr><w:trPr><w:cantSplit/></w:trPr>${[
            wCell(wPara(wRun(`${b.no}`, { size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }), t24Cols[0]),
            wCell(wPara(wRun(b.nama, { size: 19 }), { spaceAfter: 0, line: 240 }), t24Cols[1]),
            wCell(wPara(wRun(formatRupiahPk(b.paguTahunan), { size: 18 }), { align: 'right', spaceAfter: 0, line: 240 }), t24Cols[2]),
            wCell(wPara(wRun(formatRupiahPk(b.targetSdPeriode), { size: 18 }), { align: 'right', spaceAfter: 0, line: 240 }), t24Cols[3]),
            wCell(wPara(wRun(formatRupiahPk(b.realisasiSdPeriode), { size: 18 }), { align: 'right', spaceAfter: 0, line: 240 }), t24Cols[4]),
            wCell(
              wPara(
                wRun(
                  b.isZeroTargetWithRealisasi
                    ? 'Belum dapat dihitung'
                    : formatPct(b.capaianPercent),
                  { bold: true, size: b.isZeroTargetWithRealisasi ? 16 : 19 }
                ),
                { align: 'center', spaceAfter: 0, line: 240 }
              ),
              t24Cols[5]
            ),
          ].join('')}</w:tr>`
      ),
      `<w:tr><w:trPr><w:cantSplit/></w:trPr>${wCell(
        wPara(wRun('Rata-rata Capaian Anggaran', { bold: true, size: 19 }), { align: 'right', spaceAfter: 0, line: 240 }),
        W - t24Cols[5],
        { shade: 'E5E7EB', span: 5 }
      )}${wCell(
        wPara(wRun(formatPct(model.rataRataCapaianAnggaran), { bold: true, size: 19 }), { align: 'center', spaceAfter: 0, line: 240 }),
        t24Cols[5],
        { shade: 'E5E7EB' }
      )}</w:tr>`,
    ];

    const table24Xml = `<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/>${SOLID_BORDERS}</w:tblPr><w:tblGrid>${t24Cols
      .map((c) => `<w:gridCol w:w="${c}"/>`)
      .join('')}</w:tblGrid>${t24Rows.join('')}</w:tbl>`;

    const efisiensiNarasiText =
      model.efisiensiPercent === null || model.kinerjaBelumDapatDihitung
        ? `Dari tabel di atas dapat dilihat bahwa rata-rata realisasi anggaran pada ${model.periodeLabel} adalah sebesar ${formatPct(
            model.rataRataCapaianAnggaran
          )}. Apabila dibandingkan dengan capaian kinerja ${model.periodeLabel} ${
            model.kinerjaBelumDapatDihitung
              ? 'yang belum dapat dihitung'
              : `sebesar ${formatPct(model.rataRataCapaianKinerja)}`
          }, maka tingkat efisiensi penggunaan sumber daya belum dapat dihitung.`
        : `Dari tabel di atas dapat dilihat bahwa rata-rata realisasi anggaran pada ${model.periodeLabel} adalah sebesar ${formatPct(
            model.rataRataCapaianAnggaran
          )}. Apabila dibandingkan dengan capaian kinerja ${model.periodeLabel} sebesar ${formatPct(
            model.rataRataCapaianKinerja
          )}, maka tingkat efisiensi penggunaan sumber daya adalah sebesar ${formatPct(
            model.efisiensiPercent
          )}.`;

    subBabCXml = [
      wSubHeading('C.', 'Capaian Anggaran', 220, mkBm('bab2-c')),
      wBodyPara(
        wRun(
          'Dalam rangka mencapai tujuan dan sasaran organisasi telah didukung dengan program dan kegiatan dalam APBD. Realisasi anggaran program dan kegiatan sebagai berikut:',
          { size: 24 }
        ),
        { spaceAfter: 120 }
      ),
      wCaptionPara(
        'Tabel',
        2,
        4,
        `Pagu Anggaran dan Realisasi Belanja Langsung Tahun Anggaran ${model.year}`,
        { spaceAfter: 80, bookmark: mkBm('tbl-2-4') }
      ),
      table24Xml,
      wBodyPara(
        wRun(efisiensiNarasiText, { size: 24 }),
        { spaceBefore: 160, spaceAfter: 80 }
      ),
      wBodyPara(
        wRun('Efisiensi tersebut dikarenakan beberapa hal di antaranya:', {
          size: 24,
        }),
        { spaceAfter: 60 }
      ),
      buildNarrativeListDocx(model.alasanEfisiensi),
    ].join('');
  }

  const formulaBox1Xml = wFormulaBox(
    `${wRun('Capaian Indikator Kinerja = ', { size: 22 })}${wOmmlFraction(
      'Realisasi',
      'Target',
      false
    )}${wRun('   x 100%', { size: 22 })}`,
    'center'
  );
  const formulaBox2Xml = wFormulaBox(
    `${wRun('Capaian Indikator Kinerja = ', { size: 22 })}${wOmmlFraction(
      'Target',
      'Realisasi',
      false
    )}${wRun('   x 100%', { size: 22 })}`,
    'center'
  );
  const formulaEfisiensiXml = model.isStruktural
    ? [
        wListItemPara('3.', 'Rumus Efisiensi', {
          spaceBefore: 80,
          spaceAfter: 20,
        }),
        wPara(
          wRun('Rumus efisiensi penggunaan sumber daya sebagai berikut:', {
            size: 24,
          }),
          {
            align: 'both',
            indentLeft: LIST_INDENT_LEFT,
            spaceAfter: 60,
            line: 360,
          }
        ),
        wFormulaBox(
          `${wRun('Efisiensi = ( ', { size: 22 })}${wOmmlFraction(
            'capaian kinerja',
            'capaian anggaran',
            true
          )}${wRun(' ) - 1 ', { size: 22 })}${wRun('x', {
            italic: true,
            size: 22,
          })}${wRun(' 100', { size: 22 })}`,
          'center'
        ),
      ].join('')
    : '';

  const bab2Xml = [
    wBabHeading('BAB II', 'AKUNTABILITAS KINERJA JABATAN', true, mkBm('bab2')),
    wSubHeading('A.', pkLabel, 0, mkBm('bab2-a')),
    wBodyPara(
      wRun(
        `${pkSentenceStart} merupakan dokumen yang berisikan penugasan dari pimpinan instansi yang lebih tinggi kepada pimpinan instansi yang lebih rendah untuk melaksanakan program/kegiatan dan sub kegiatan yang disertai dengan indikator kinerja. Melalui ${pkLabel.toLowerCase()}, terwujudlah komitmen penerima amanah dan kesepakatan antara penerima dan pemberi amanah atas kinerja terukur tertentu berdasarkan tugas, fungsi, dan wewenang serta sumber daya yang tersedia.`,
        { size: 24 }
      ),
      { spaceAfter: 80 }
    ),
    wBodyPara(
      wRun(
        `${pkLabel} ${jabTitle} Tahun ${model.year} adalah sebagai berikut:`,
        { size: 24 }
      ),
      { spaceAfter: 120 }
    ),
    wCaptionPara('Tabel', 2, 1, `${pkLabel} ${jabTitle} Tahun ${model.year}`, {
      spaceAfter: 80,
      bookmark: mkBm('tbl-2-1'),
    }),
    table21Xml,
    wSubHeading('B.', 'Capaian Kinerja', 240, mkBm('bab2-b')),
    wBodyPara(
      wRun(
        'Pengukuran capaian kinerja dilakukan dengan cara membandingkan antara target dengan realisasi indikator kinerja kegiatan.',
        { size: 24 }
      ),
      { spaceAfter: 80 }
    ),
    wListItemPara(
      '1.',
      'Apabila semakin tinggi realisasi menunjukkan semakin tingginya kinerja atau semakin rendah realisasi menunjukkan makin rendahnya kinerja dengan rumus:',
      { spaceAfter: 60 }
    ),
    formulaBox1Xml,
    wListItemPara(
      '2.',
      'Apabila semakin tinggi realisasi menunjukkan semakin rendahnya kinerja atau semakin rendah realisasi menunjukkan semakin tingginya kinerja, rumus:',
      { spaceBefore: 60, spaceAfter: 60 }
    ),
    formulaBox2Xml,
    formulaEfisiensiXml,
    wPara(wRun('CAPAIAN INDIKATOR KINERJA', { size: 24 }), {
      align: 'left',
      indentLeft: SUB_INDENT_LEFT,
      spaceBefore: 120,
      spaceAfter: 60,
      line: 360,
    }),
    wBodyPara(
      wRun(
        'Penilaian capaian kinerja untuk setiap indikator kinerja sasaran sesuai Permendagri Nomor 54 Tahun 2010, menggunakan interpretasi penilaian dengan pengukuran dengan skala ordinal yaitu:',
        { size: 24 }
      ),
      { spaceAfter: 100 }
    ),
    wCaptionPara('Tabel', 2, 2, 'Pengukuran dengan Skala Ordinal', {
      spaceAfter: 80,
      bookmark: mkBm('tbl-2-2'),
    }),
    table22Xml,
    wBodyPara(
      wRun(
        `Adapun capaian kinerja ${jabTitle} ${model.periodeLabel} Tahun ${model.year} sebagaimana Tabel 2.3 di bawah ini:`,
        { size: 24 }
      ),
      { spaceBefore: 180, spaceAfter: 100 }
    ),
    wCaptionPara(
      'Tabel',
      2,
      3,
      `Pengukuran Kinerja ${jabTitle} ${model.periodeLabel} Tahun ${model.year}`,
      { spaceAfter: 80, bookmark: mkBm('tbl-2-3') }
    ),
    table23Xml,
    wBodyPara(
      wRun(
        model.kinerjaBelumDapatDihitung
          ? `Dari tabel di atas dapat dilihat bahwa capaian kinerja ${jabTitle} pada ${model.periodeLabel} belum dapat dihitung${
              model.rataRataCapaianKinerja === 0 ? ' (rata-rata capaian 0%)' : ''
            }.${
              model.kinerjaBelumDapatDihitungNote
                ? ` ${model.kinerjaBelumDapatDihitungNote}`
                : ''
            }`
          : `Dari tabel di atas dapat dilihat bahwa rata-rata capaian kinerja ${jabTitle} adalah sebesar ${formatPct(
              model.rataRataCapaianKinerja
            )} dengan kategori ${model.kategoriKinerja}.${
              model.hasZeroTargetWithRealisasi &&
              model.kinerjaBelumDapatDihitungNote
                ? ` ${model.kinerjaBelumDapatDihitungNote}`
                : ''
            }`,
        { size: 24 }
      ),
      { spaceBefore: 160, spaceAfter: 100 }
    ),
    wBodyPara(
      wRun(
        `Faktor Pendukung keberhasilan capaian kinerja pada ${model.periodeLabel} ini adalah sebagai berikut:`,
        { bold: true, size: 24 }
      ),
      { spaceAfter: 60 }
    ),
    buildNarrativeListDocx(model.faktorPendukung),
    wBodyPara(
      wRun(
        `Faktor Penghambat capaian kinerja pada ${model.periodeLabel} ini adalah sebagai berikut:`,
        { bold: true, size: 24 }
      ),
      { spaceBefore: 100, spaceAfter: 60 }
    ),
    buildNarrativeListDocx(model.faktorPenghambat),
    wBodyPara(
      wRun(
        'Upaya yang dilakukan guna mendukung capaian kinerja pada periode selanjutnya adalah sebagai berikut:',
        { bold: true, size: 24 }
      ),
      { spaceBefore: 100, spaceAfter: 60 }
    ),
    buildNarrativeListDocx(model.upayaTindakLanjut),
    subBabCXml,
  ].join('');

  const bab3Xml = [
    wBabHeading('BAB III', 'PENUTUP', true, mkBm('bab3')),
    wSubHeading('A.', 'Kesimpulan', 0, mkBm('bab3-a')),
    wBodyPara(
      wRun(
        model.kinerjaBelumDapatDihitung
          ? `Berdasarkan hasil pengukuran kinerja di atas dapat disimpulkan bahwa realisasi capaian kinerja ${jabTitle} ${model.periodeLabel} Tahun ${model.year} belum dapat dihitung${
              model.rataRataCapaianKinerja === 0 ? ' (rata-rata capaian 0%)' : ''
            }.${
              model.kinerjaBelumDapatDihitungNote
                ? ` ${model.kinerjaBelumDapatDihitungNote}`
                : ''
            }`
          : `Berdasarkan hasil pengukuran kinerja di atas dapat disimpulkan bahwa realisasi capaian kinerja ${jabTitle} ${model.periodeLabel} Tahun ${model.year} adalah sebesar ${formatPct(
              model.rataRataCapaianKinerja
            )} dengan kategori "${model.kategoriKinerja}".${
              model.hasZeroTargetWithRealisasi &&
              model.kinerjaBelumDapatDihitungNote
                ? ` ${model.kinerjaBelumDapatDihitungNote}`
                : ''
            }`,
        { size: 24 }
      ),
      { spaceAfter: 180 }
    ),
    wSubHeading('B.', 'Rekomendasi', 0, mkBm('bab3-b')),
    wBodyPara(
      wRun(
        `Berdasarkan kesimpulan di atas, maka yang dapat direkomendasikan untuk perbaikan perencanaan kinerja ${jabTitle} ${model.periodeLabel} Tahun ${model.year} adalah sebagai berikut:`,
        { size: 24 }
      ),
      { spaceAfter: 80 }
    ),
    buildNarrativeListDocx(model.rekomendasi),
    wPara('', { spaceBefore: 260, spaceAfter: 0, line: 240 }),
    buildAlignedTwoColSigDocx(model, W, true),
  ].join('');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">
  <w:body>
    ${coverXml}
    ${kataPengantarXml}
    ${daftarIsiXml}
    ${daftarTabelXml}
    ${daftarGambarXml}
    ${bab1Xml}
    ${bab2Xml}
    ${bab3Xml}
    ${sectBodyXml}
  </w:body>
</w:document>`;

  const footerRomanXml = buildFooterXml(model, 'i');
  const footerArabicXml = buildFooterXml(model, '1');

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/>
        <w:sz w:val="24"/>
        <w:szCs w:val="24"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:after="100" w:line="360" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:qFormat/>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:next w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:keepNext/>
      <w:outlineLvl w:val="0"/>
    </w:pPr>
    <w:rPr>
      <w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/>
      <w:b/>
      <w:bCs/>
      <w:sz w:val="32"/>
      <w:szCs w:val="32"/>
    </w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:next w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:keepNext/>
      <w:outlineLvl w:val="1"/>
    </w:pPr>
    <w:rPr>
      <w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/>
      <w:b/>
      <w:bCs/>
      <w:sz w:val="24"/>
      <w:szCs w:val="24"/>
    </w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Caption">
    <w:name w:val="caption"/>
    <w:basedOn w:val="Normal"/>
    <w:next w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:keepNext/>
      <w:jc w:val="center"/>
    </w:pPr>
    <w:rPr>
      <w:rFonts w:ascii="${FONT_NAME}" w:hAnsi="${FONT_NAME}" w:cs="${FONT_NAME}"/>
      <w:b/>
      <w:bCs/>
      <w:sz w:val="22"/>
      <w:szCs w:val="22"/>
    </w:rPr>
  </w:style>
</w:styles>`;

  const settingsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"/>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
  <Override PartName="/word/footer2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelParts: string[] = [
    '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
    '<Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>',
    '<Relationship Id="rIdFooterRoman" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>',
    '<Relationship Id="rIdFooterArabic" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer2.xml"/>',
  ];
  if (hasCoverLines) {
    docRelParts.push(
      '<Relationship Id="rIdCoverLines" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/cover-lines.png"/>'
    );
  }
  if (hasStruktur) {
    docRelParts.push(
      '<Relationship Id="rIdStruktur" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/struktur.png"/>'
    );
  }
  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${docRelParts.join('\n  ')}
</Relationships>`;

  const encoder = new TextEncoder();
  const entries: ZipEntry[] = [
    { name: '[Content_Types].xml', data: encoder.encode(contentTypesXml) },
    { name: '_rels/.rels', data: encoder.encode(rootRelsXml) },
    { name: 'word/_rels/document.xml.rels', data: encoder.encode(docRelsXml) },
    { name: 'word/document.xml', data: encoder.encode(documentXml) },
    { name: 'word/styles.xml', data: encoder.encode(stylesXml) },
    { name: 'word/settings.xml', data: encoder.encode(settingsXml) },
    { name: 'word/footer1.xml', data: encoder.encode(footerRomanXml) },
    { name: 'word/footer2.xml', data: encoder.encode(footerArabicXml) },
  ];
  if (hasCoverLines && assets?.coverLinesPngBytes) {
    entries.push({
      name: 'word/media/cover-lines.png',
      data: assets.coverLinesPngBytes,
    });
  }
  if (hasStruktur && assets?.strukturPngBytes) {
    entries.push({
      name: 'word/media/struktur.png',
      data: assets.strukturPngBytes,
    });
  }

  return buildStoreZip(entries);
}

async function rasterizeSvgToPngBytes(
  svgString: string,
  width: number,
  height: number
): Promise<Uint8Array | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }
  try {
    const scale = 2;
    const svgBlob = new Blob([svgString], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(svgBlob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = (e) => reject(e);
        el.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!pngBlob) return null;
      return new Uint8Array(await pngBlob.arrayBuffer());
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

export async function downloadDokumenLkjDocx(
  model: DokumenLkjModel,
  tocPageOverrides?: Record<string, string>
): Promise<void> {
  const coverLines = renderCoverLinesSvg();
  const [coverLinesPngBytes, strukturPngBytes] = await Promise.all([
    rasterizeSvgToPngBytes(coverLines.svg, coverLines.width, coverLines.height),
    rasterizeSvgToPngBytes(
      model.strukturSvg,
      model.strukturSvgWidth,
      model.strukturSvgHeight
    ),
  ]);

  const bytes = generateDokumenLkjDocxBytes(model, {
    coverLinesPngBytes,
    strukturPngBytes,
    tocPageOverrides,
  });

  const blob = new Blob([bytes as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const safeName = model.pihakPertama.nama
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const fileName = `LKj_${model.periode.toUpperCase()}_${model.year}_${safeName}.docx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Opens an A4 Portrait print/PDF view with discrete 297mm sheets so every page pins its footer to the bottom edge.
export function buildDokumenLkjHtmlDocument(
  model: DokumenLkjModel,
  opts?: { previewMode?: boolean }
): string {
  const isPreview = Boolean(opts?.previewMode);
  const coverLinesSvg = renderCoverLinesSvg().svg;
  const jabTitle = model.pihakPertama.jabatan;
  const pkLabel = model.pkPhrase;
  const pkSentenceStart =
    model.tahapan === 'Perubahan'
      ? 'Perjanjian kinerja perubahan'
      : 'Perjanjian kinerja';
  const coverTitle =
    model.periode === 'tahunan'
      ? `LAPORAN KINERJA TAHUN ${model.year}`
      : `LAPORAN KINERJA ${model.periodeUpperTitle} TAHUN ${model.year}`;
  const bab1TitleOnly = model.isStruktural
    ? 'Tugas Pokok dan Fungsi Jabatan'
    : 'Tugas Pokok';
  const [coverLineOpd, coverLineKota, coverLineTahun] = model.coverBottomLines;
  const { daftarIsi, daftarTabel, daftarGambar } =
    buildLkjFrontMatterLists(model);

  const footerTextHtml = `<em>Laporan Kinerja ${htmlEscape(
    model.periodeLabel
  )} ${htmlEscape(jabTitle)}</em> | <strong>${htmlEscape(
    model.unitKerja.toUpperCase()
  )}, ${model.year}</strong>`;

  const DOTS = '.'.repeat(180);
  const renderTocHtml = (items: LkjTocItem[]) =>
    items
      .map((it) => {
        const refAttr = it.tocTarget
          ? ` data-toc-ref="${htmlEscape(it.tocTarget)}"`
          : '';
        if (it.prefix) {
          return `<div class="toc-prefixed">
            <span class="toc-pfx">${htmlEscape(it.prefix)}</span>
            <div class="toc-body">
              <span class="toc-txt">${htmlEscape(it.title)}</span><span class="toc-leader" aria-hidden="true">${DOTS}</span>
              <span class="toc-pg"${refAttr}>${htmlEscape(it.page)}</span>
            </div>
          </div>`;
        }
        return `<div class="toc-prefixed ${it.isMain ? 'toc-bold' : 'toc-indent'}">
          <div class="toc-body">
            <span class="toc-txt">${htmlEscape(it.title)}</span><span class="toc-leader" aria-hidden="true">${DOTS}</span>
            <span class="toc-pg"${refAttr}>${htmlEscape(it.page)}</span>
          </div>
        </div>`;
      })
      .join('');

  const renderAlignedSigHtml = (includeLeft: boolean) => `
    <table class="sig-grid">
      <tr>
        <td>
          ${
            includeLeft
              ? `<div>Mengetahui,</div><div style="font-weight:700;">${htmlEscape(
                  model.pihakKedua.jabatan
                )}</div>`
              : ''
          }
        </td>
        <td>
          <div>${htmlEscape(model.kota)}, ${htmlEscape(model.tanggalFormatted)}</div>
          <div style="font-weight:700;">${htmlEscape(jabTitle)}</div>
        </td>
      </tr>
      <tr>
        <td class="anchor-cell">${
          includeLeft && model.includeAnchor
            ? htmlEscape(model.anchorPihakKedua)
            : '&nbsp;'
        }</td>
        <td class="anchor-cell">${
          model.includeAnchor ? htmlEscape(model.anchorPihakPertama) : '&nbsp;'
        }</td>
      </tr>
      <tr>
        <td>
          ${
            includeLeft
              ? `<div style="font-weight:700; text-decoration:underline;">${htmlEscape(
                  model.pihakKedua.nama
                )}</div>${
                  !model.pihakKedua.isWaliKota && model.pihakKedua.nip
                    ? `<div style="font-size:11pt;">NIP. ${htmlEscape(
                        model.pihakKedua.nip
                      )}</div>`
                    : ''
                }`
              : ''
          }
        </td>
        <td>
          <div style="font-weight:700; text-decoration:underline;">${htmlEscape(
            model.pihakPertama.nama
          )}</div>
          ${
            !includeLeft && model.pihakPertama.pangkatGolongan
              ? `<div style="font-size:11pt;">${htmlEscape(
                  model.pihakPertama.pangkatGolongan
                )}</div>`
              : ''
          }
          ${
            model.pihakPertama.nip
              ? `<div style="font-size:11pt;">NIP. ${htmlEscape(
                  model.pihakPertama.nip
                )}</div>`
              : ''
          }
        </td>
      </tr>
    </table>`;

  const tupoksiHtml = parseTupoksiBlocks(model.tugasPokokFungsi)
    .map((blk) =>
      blk.kind === 'numbered'
        ? `<div class="num-item"><span class="num-lbl">${htmlEscape(
            blk.num
          )}</span><div class="num-body">${htmlEscape(blk.text)}</div></div>`
        : `<p class="para-indent">${htmlEscape(blk.text)}</p>`
    )
    .join('');

  const renderNarrativeListHtml = (items: string[]): string => {
    const safeItems = items.length > 0 ? items : ['Tidak ada'];
    return safeItems
      .map(
        (l, idx) =>
          `<div class="num-item"><span class="num-lbl">${idx + 1}.</span><div class="num-body">${htmlEscape(l)}</div></div>`
      )
      .join('');
  };

  let t21GroupSeq = 0;
  const t21Body = model.pkModel.sections
    .map((sec) => {
      const secGrp = `s-${++t21GroupSeq}`;
      const secH = sec.sectionTitle
        ? `<tr class="subsec" data-row-group="${secGrp}"><td colspan="5"><strong>${htmlEscape(
            sec.sectionTitle
          )}</strong></td></tr>`
        : '';
      const rows = sec.groups
        .map((g) => {
          const grpId = `g-${++t21GroupSeq}`;
          return g.items
            .map((it, i) => {
              const rs =
                g.items.length > 1 ? ` rowspan="${g.items.length}"` : '';
              const firstCols =
                i === 0
                  ? `<td${rs} style="text-align:center;">${g.no}</td><td${rs}>${htmlEscape(
                      g.sasaranLabel
                    )}</td>`
                  : '';
              const ketHtml = it.hideKeterangan
                ? ''
                : `<div><strong>Formulasi:</strong> ${htmlEscape(
                    it.formulasi
                  ).replace(/\n/g, '<br/>')}</div><div><strong>Tipe capaian:</strong> ${htmlEscape(
                    it.tipeCapaian
                  )}</div><div><strong>Sumber data:</strong> ${htmlEscape(
                    it.sumberData
                  )}</div>`;
              return `<tr data-row-group="${grpId}">
                ${firstCols}
                <td>${htmlEscape(it.indikator)}</td>
                <td style="text-align:center;">${htmlEscape(it.targetDisplay)}</td>
                <td>${ketHtml}</td>
              </tr>`;
            })
            .join('');
        })
        .join('');
      return secH + rows;
    })
    .join('');

  let t23GroupSeq = 0;
  const t23Body = model.measurementSections
    .map((sec) => {
      const sId = `m-${++t23GroupSeq}`;
      let activeGrpId = `mr-${++t23GroupSeq}`;
      return `<tr class="subsec" data-row-group="${sId}"><td colspan="7"><strong>${htmlEscape(
        sec.sectionLabel
      )}</strong></td></tr>${sec.rows
        .map((r) => {
          if (r.groupSize >= 1) {
            activeGrpId = `mr-${++t23GroupSeq}`;
          }
          const rs = r.groupSize > 1 ? ` rowspan="${r.groupSize}"` : '';
          const firstCols =
            r.groupSize !== 0
              ? `<td${rs} style="text-align:center;">${r.no}</td><td${rs}>${htmlEscape(
                  r.sasaran
                )}</td>`
              : '';
          return `<tr data-row-group="${activeGrpId}">
            ${firstCols}
            <td>${htmlEscape(r.indikator)}</td>
            <td style="text-align:center;">${htmlEscape(r.targetTahunanDisplay)}</td>
            <td style="text-align:center;">${htmlEscape(r.targetPeriodeDisplay)}</td>
            <td style="text-align:center;">${htmlEscape(r.realisasiPeriodeDisplay)}</td>
            <td style="text-align:center;"><strong>${htmlEscape(
              r.isZeroTargetWithRealisasi
                ? 'Belum dapat dihitung'
                : formatPct(r.capaianPercent)
            )}</strong></td>
          </tr>`;
        })
        .join('')}`;
    })
    .join('');

  const rumusEfisiensiHtml = model.isStruktural
    ? `<div class="num-item">
         <span class="num-lbl">3.</span>
         <div class="num-body">
           <div>Rumus Efisiensi</div>
           <div style="margin-top:2px;">Rumus efisiensi penggunaan sumber daya sebagai berikut:</div>
           <div class="formula-box" style="text-align:center;">
             Efisiensi = ( <span class="frac"><em>capaian kinerja</em><span><em>capaian anggaran</em></span></span> ) &minus; 1 <em>x</em> 100
           </div>
         </div>
       </div>`
    : '';

  const efisiensiHtmlParagraph =
    model.efisiensiPercent === null || model.kinerjaBelumDapatDihitung
      ? `<p class="para-indent" style="margin-top:10px;">Dari tabel di atas dapat dilihat bahwa rata-rata realisasi anggaran pada ${htmlEscape(model.periodeLabel)} adalah sebesar <strong>${htmlEscape(formatPct(model.rataRataCapaianAnggaran))}</strong>. Apabila dibandingkan dengan capaian kinerja ${htmlEscape(model.periodeLabel)} ${model.kinerjaBelumDapatDihitung ? 'yang <strong>belum dapat dihitung</strong>' : `sebesar <strong>${htmlEscape(formatPct(model.rataRataCapaianKinerja))}</strong>`}, maka tingkat efisiensi penggunaan sumber daya <strong>belum dapat dihitung</strong>.</p>`
      : `<p class="para-indent" style="margin-top:10px;">Dari tabel di atas dapat dilihat bahwa rata-rata realisasi anggaran pada ${htmlEscape(model.periodeLabel)} adalah sebesar <strong>${htmlEscape(formatPct(model.rataRataCapaianAnggaran))}</strong>. Apabila dibandingkan dengan capaian kinerja ${htmlEscape(model.periodeLabel)} sebesar <strong>${htmlEscape(formatPct(model.rataRataCapaianKinerja))}</strong>, maka tingkat efisiensi penggunaan sumber daya adalah sebesar <strong>${htmlEscape(formatPct(model.efisiensiPercent))}</strong>.</p>`;

  const budgetSectionHtml = model.isStruktural
    ? `<div class="sub-head keep-next" data-toc-id="bab2-c"><span class="sub-ltr">C.</span><span>Capaian Anggaran</span></div>
       <p class="para-indent">Dalam rangka mencapai tujuan dan sasaran organisasi telah didukung dengan program dan kegiatan dalam APBD. Realisasi anggaran program dan kegiatan sebagai berikut:</p>
       <div class="tbl-cap keep-next" data-toc-id="tbl-2-4">Tabel 2. 4 Pagu Anggaran dan Realisasi Belanja Langsung Tahun Anggaran ${model.year}</div>
       <table class="doc-tbl">
         <thead>
           <tr>
             <th style="width:6%;">No</th>
             <th style="width:36%;">${htmlEscape(model.budgetColumnHeader)}</th>
             <th style="width:16%;">Pagu Tahunan (Rp)</th>
             <th style="width:16%;">Target ${htmlEscape(model.periodeShortCol)} (Rp)</th>
             <th style="width:16%;">Realisasi ${htmlEscape(model.periodeShortCol)} (Rp)</th>
             <th style="width:10%;">% Capaian</th>
           </tr>
         </thead>
         <tbody>
           ${model.budgetRows
             .map(
               (b) => `<tr data-row-group="br-${b.no}">
                 <td style="text-align:center;">${b.no}</td>
                 <td>${htmlEscape(b.nama)}</td>
                 <td style="text-align:right; white-space:nowrap;">${htmlEscape(formatRupiahPk(b.paguTahunan))}</td>
                 <td style="text-align:right; white-space:nowrap;">${htmlEscape(formatRupiahPk(b.targetSdPeriode))}</td>
                 <td style="text-align:right; white-space:nowrap;">${htmlEscape(formatRupiahPk(b.realisasiSdPeriode))}</td>
                 <td style="text-align:center;"><strong>${htmlEscape(
                   b.isZeroTargetWithRealisasi
                     ? 'Belum dapat dihitung'
                     : formatPct(b.capaianPercent)
                 )}</strong></td>
               </tr>`
             )
             .join('')}
           <tr class="total-row" data-row-group="br-total">
             <td colspan="5" style="text-align:right;"><strong>Rata-rata Capaian Anggaran</strong></td>
             <td style="text-align:center;"><strong>${htmlEscape(formatPct(model.rataRataCapaianAnggaran))}</strong></td>
           </tr>
         </tbody>
       </table>
       ${efisiensiHtmlParagraph}
       <p class="para-indent keep-next">Efisiensi tersebut dikarenakan beberapa hal di antaranya:</p>
       ${renderNarrativeListHtml(model.alasanEfisiensi)}`
    : '';

  const sigAlignCss = model.ttdAlign === 'left' ? 'left' : 'center';
  const sigCellPadCss = model.ttdAlign === 'left' ? '0 14px' : '0 6px';
  const t23TotalHtmlText = model.kinerjaBelumDapatDihitung
    ? model.rataRataCapaianKinerja === 0
      ? '0% (Belum dapat dihitung)'
      : 'Belum dapat dihitung'
    : formatPct(model.rataRataCapaianKinerja);
  const kinerjaSummaryHtmlPara = model.kinerjaBelumDapatDihitung
    ? `<p class="para-indent" style="margin-top:8px;">Dari tabel di atas dapat dilihat bahwa capaian kinerja ${htmlEscape(jabTitle)} pada ${htmlEscape(model.periodeLabel)} <strong>belum dapat dihitung</strong>${model.rataRataCapaianKinerja === 0 ? ' (rata-rata capaian <strong>0%</strong>)' : ''}.${model.kinerjaBelumDapatDihitungNote ? ` ${htmlEscape(model.kinerjaBelumDapatDihitungNote)}` : ''}</p>`
    : `<p class="para-indent" style="margin-top:8px;">Dari tabel di atas dapat dilihat bahwa rata-rata capaian kinerja ${htmlEscape(jabTitle)} adalah sebesar <strong>${htmlEscape(formatPct(model.rataRataCapaianKinerja))}</strong> dengan kategori <strong>${htmlEscape(model.kategoriKinerja)}</strong>.${model.hasZeroTargetWithRealisasi && model.kinerjaBelumDapatDihitungNote ? ` ${htmlEscape(model.kinerjaBelumDapatDihitungNote)}` : ''}</p>`;
  const kesimpulanHtmlPara = model.kinerjaBelumDapatDihitung
    ? `<p class="para-indent">Berdasarkan hasil pengukuran kinerja di atas dapat disimpulkan bahwa realisasi capaian kinerja ${htmlEscape(jabTitle)} ${htmlEscape(model.periodeLabel)} Tahun ${model.year} <strong>belum dapat dihitung</strong>${model.rataRataCapaianKinerja === 0 ? ' (rata-rata capaian <strong>0%</strong>)' : ''}.${model.kinerjaBelumDapatDihitungNote ? ` ${htmlEscape(model.kinerjaBelumDapatDihitungNote)}` : ''}</p>`
    : `<p class="para-indent">Berdasarkan hasil pengukuran kinerja di atas dapat disimpulkan bahwa realisasi capaian kinerja ${htmlEscape(jabTitle)} ${htmlEscape(model.periodeLabel)} Tahun ${model.year} adalah sebesar <strong>${htmlEscape(formatPct(model.rataRataCapaianKinerja))}</strong> dengan kategori <strong>"${htmlEscape(model.kategoriKinerja)}"</strong>.${model.hasZeroTargetWithRealisasi && model.kinerjaBelumDapatDihitungNote ? ` ${htmlEscape(model.kinerjaBelumDapatDihitungNote)}` : ''}</p>`;

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${htmlEscape(coverTitle)} - ${htmlEscape(model.pihakPertama.nama)}</title>
  <style>
    @page { size: 210mm 297mm; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: Cambria, Georgia, "Times New Roman", serif; color: #000; font-size: 12pt; line-height: 1.55; background: #fff; }
    .a4-sheet { width: 210mm; height: 297mm; padding: 30mm 23mm 11mm 23mm; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; break-after: page; overflow: hidden; background: #fff; }
    .a4-sheet:last-child { page-break-after: auto; break-after: auto; }
    .sheet-body { flex: 1 1 auto; overflow: hidden; }
    .cover-sheet { padding: 30mm 23mm 26mm 23mm; align-items: center; text-align: center; }
    .cover-sheet h1 { font-size: 14pt; margin: 0 0 14px 0; }
    .cover-sheet h2 { font-size: 14pt; margin: 0; }
    .cover-lines { display: flex; align-items: center; justify-content: center; flex: 1; }
    .cover-lines svg { height: 115mm; width: auto; }
    .cover-opd { font-weight: 700; font-size: 11pt; white-space: nowrap; }
    .cover-kota { font-weight: 700; font-size: 12pt; margin-top: 12px; }
    h2.front-title { text-align: center; font-size: 16pt; font-weight: 700; margin: 0 0 20px 0; }
    .bab-head { text-align: left; color: #943634; font-weight: 700; font-size: 24pt; line-height: 1.15; border-bottom: 2px solid #943634; padding-bottom: 6px; margin: 0 0 16px 0; }
    .sub-head { display: flex; align-items: baseline; font-size: 12pt; font-weight: 700; margin: 12px 0 6px 0; }
    .sub-ltr { width: 28px; flex-shrink: 0; }
    .para-front { text-align: justify; text-indent: 1.25cm; margin: 0 0 10px 0; }
    .para-indent { text-align: justify; padding-left: 28px; text-indent: 1.25cm; margin: 0 0 8px 0; }
    .sub-label { padding-left: 28px; margin: 10px 0 4px 0; }
    .num-item { display: flex; align-items: baseline; padding-left: 28px; margin: 3px 0 5px 0; text-align: justify; }
    .num-lbl { width: 24px; flex-shrink: 0; }
    .num-body { flex: 1; }
    .formula-box { border: 2px solid #c0504d; padding: 7px 14px; margin: 6px 0 10px 0; font-size: 11pt; text-align: center; }
    .frac { display: inline-flex; flex-direction: column; align-items: center; vertical-align: middle; margin: 0 6px; font-size: 10pt; line-height: 1.15; }
    .frac > *:first-child { border-bottom: 1px solid #000; padding: 0 5px 2px 5px; }
    .frac > *:last-child { padding: 2px 5px 0 5px; }
    .tbl-cap { text-align: center; font-weight: 700; font-size: 11pt; margin: 10px 0 6px 0; }
    table.doc-tbl { width: 100%; border-collapse: collapse; font-size: 9pt; line-height: 1.32; margin-bottom: 6px; }
    table.doc-tbl th, table.doc-tbl td { border: 1px solid #000; padding: 4px 5px; vertical-align: top; }
    table.doc-tbl thead th, table.doc-tbl tr.total-row td { background: #e5e7eb; }
    table.doc-tbl tr.subsec td { background: #f3f4f6; }
    .toc-prefixed { display: flex; align-items: flex-start; margin-bottom: 8px; font-size: 12pt; line-height: 1.65; }
    .toc-bold { font-weight: 700; }
    .toc-indent { padding-left: 28px; }
    .toc-pfx { width: 84px; flex-shrink: 0; }
    .toc-body { position: relative; flex: 1; overflow: hidden; padding-right: 36px; }
    .toc-txt { background: #fff; padding-right: 4px; position: relative; z-index: 2; }
    .toc-leader { position: absolute; white-space: nowrap; padding-left: 3px; letter-spacing: 2px; color: #222; user-select: none; z-index: 1; }
    .toc-pg { position: absolute; right: 0; bottom: 0; background: #fff; padding-left: 6px; z-index: 2; font-variant-numeric: tabular-nums; }
    .svg-box { text-align: center; margin: 8px 0 12px 0; }
    .svg-box svg { max-width: 100%; max-height: 135mm; height: auto; }
    .sig-grid { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12pt; line-height: 1.38; }
    .sig-grid td { width: 50%; text-align: ${sigAlignCss}; vertical-align: top; padding: ${sigCellPadCss}; }
    .sig-grid td.anchor-cell { height: 108px; vertical-align: middle; font-family: monospace; font-size: 10pt; }
    .doc-footer { flex-shrink: 0; display: flex; align-items: stretch; margin-top: 10mm; font-size: 9pt; }
    .ftr-num { width: 42px; background: #943634; color: #fff; font-weight: 700; display: flex; align-items: center; justify-content: center; padding: 4px 6px; }
    .ftr-text { flex: 1; border-top: 1px solid #52525b; padding: 4px 8px; }
    @media screen { body { background: ${
      isPreview ? 'transparent' : '#d6d3d1'
    }; padding: ${
      isPreview ? '0' : '16px 0'
    }; } .a4-sheet { margin: 0 auto 20px auto; box-shadow: 0 4px 18px rgba(0,0,0,0.14); border: 1px solid #d4d4d8; } .a4-sheet:last-child { margin-bottom: 0; } }
    @media print { body { background: #fff; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; } .a4-sheet { margin: 0; box-shadow: none; } }
  </style>
</head>
<body>
  <div id="pages-root">
    <section class="a4-sheet cover-sheet">
      <div>
        <h1>${htmlEscape(coverTitle)}</h1>
        <h2>${htmlEscape(jabTitle.toUpperCase())}</h2>
      </div>
      <div class="cover-lines">${coverLinesSvg}</div>
      <div>
        <div class="cover-opd">${htmlEscape(coverLineOpd)}</div>
        <div class="cover-kota">${htmlEscape(coverLineKota)}</div>
        <div class="cover-kota">${htmlEscape(coverLineTahun)}</div>
      </div>
    </section>
  </div>

  <div id="flow-source" style="display:none;">
    <div class="flow-chapter" data-num-style="roman">
      <h2 class="front-title keep-next" data-toc-id="kata-pengantar">KATA PENGANTAR</h2>
      <p class="para-front">Puji syukur kami panjatkan ke hadirat Allah SWT karena atas limpahan rahmat dan karunia-Nya maka Laporan Kinerja (LKj) ${htmlEscape(jabTitle)} ${htmlEscape(model.periodeLabel)} Tahun ${model.year} dapat diselesaikan tepat waktu. Laporan Kinerja (LKj) sebagai bagian dari Sistem Akuntabilitas Kinerja Instansi Pemerintah (SAKIP) merupakan salah satu cara untuk mewujudkan tata kepemerintahan yang baik (good governance), mendorong peningkatan pelayanan publik dan mencegah praktik Korupsi, Kolusi, dan Nepotisme (KKN). Hal ini sekaligus bentuk laporan akuntabilitas kepada masyarakat umumnya dan Aparatur Sipil Negara pada khususnya bahwa ${htmlEscape(jabTitle)} mempunyai komitmen dan tekad yang kuat untuk melaksanakan kinerja organisasi yang berorientasi pada hasil yang berupa output maupun outcomes.</p>
      <p class="para-front">Di sisi yang lain laporan ini juga disusun untuk memberikan gambaran tentang tingkat keberhasilan capaian kinerja secara berkala dalam pelaksanaan tugas pokok, fungsi, dan kewenangan di dalam pengelolaan manajemen kinerja sebagai bentuk pertanggungjawaban kinerja. Sebagai media akuntabilitas kinerja, melalui laporan ini dapat diketahui tingkat efektivitas dan efisiensi kinerja ${htmlEscape(jabTitle)} melalui pelaksanaan tugas dengan mendasarkan pada ${htmlEscape(pkLabel)} Tahun ${model.year} yang telah ditetapkan.</p>
      ${renderAlignedSigHtml(false)}
    </div>

    <div class="flow-chapter" data-num-style="roman">
      <h2 class="front-title keep-next" data-toc-id="daftar-isi">DAFTAR ISI</h2>
      ${renderTocHtml(daftarIsi)}
    </div>

    <div class="flow-chapter" data-num-style="roman">
      <h2 class="front-title keep-next" data-toc-id="daftar-tabel">DAFTAR TABEL</h2>
      ${renderTocHtml(daftarTabel)}
    </div>

    <div class="flow-chapter" data-num-style="roman">
      <h2 class="front-title keep-next" data-toc-id="daftar-gambar">DAFTAR GAMBAR</h2>
      ${renderTocHtml(daftarGambar)}
    </div>

    <div class="flow-chapter" data-num-style="arabic">
      <div class="bab-head keep-next" data-toc-id="bab1"><div>BAB I</div><div>PENDAHULUAN</div></div>
      <div class="sub-head keep-next" data-toc-id="bab1-a"><span class="sub-ltr">A.</span><span>${htmlEscape(bab1TitleOnly)}</span></div>
      ${tupoksiHtml}
      <div class="sub-head keep-next" data-toc-id="bab1-b"><span class="sub-ltr">B.</span><span>Struktur Jabatan</span></div>
      <p class="para-indent">Struktur organisasi jabatan ${htmlEscape(jabTitle)}, sebagaimana Gambar 1.1 di bawah ini:</p>
      <div class="tbl-cap keep-next" data-toc-id="gbr-1-1">Gambar 1. 1 Struktur Organisasi Jabatan ${htmlEscape(jabTitle)}</div>
      <div class="svg-box">${model.strukturSvg}</div>
    </div>

    <div class="flow-chapter" data-num-style="arabic">
      <div class="bab-head keep-next" data-toc-id="bab2"><div>BAB II</div><div>AKUNTABILITAS KINERJA JABATAN</div></div>
      <div class="sub-head keep-next" data-toc-id="bab2-a"><span class="sub-ltr">A.</span><span>${htmlEscape(pkLabel)}</span></div>
      <p class="para-indent">${htmlEscape(pkSentenceStart)} merupakan dokumen yang berisikan penugasan dari pimpinan instansi yang lebih tinggi kepada pimpinan instansi yang lebih rendah untuk melaksanakan program/kegiatan dan sub kegiatan yang disertai dengan indikator kinerja. Melalui ${htmlEscape(pkLabel.toLowerCase())}, terwujudlah komitmen penerima amanah dan kesepakatan antara penerima dan pemberi amanah atas kinerja terukur tertentu berdasarkan tugas, fungsi, dan wewenang serta sumber daya yang tersedia.</p>
      <p class="para-indent">${htmlEscape(pkLabel)} ${htmlEscape(jabTitle)} Tahun ${model.year} adalah sebagai berikut:</p>
      <div class="tbl-cap keep-next" data-toc-id="tbl-2-1">Tabel 2. 1 ${htmlEscape(pkLabel)} ${htmlEscape(jabTitle)} Tahun ${model.year}</div>
      <table class="doc-tbl">
        <thead><tr><th style="width:5%;">NO.</th><th style="width:23%;">${htmlEscape(model.pkModel.sasaranColumnHeader)}</th><th style="width:26%;">INDIKATOR KINERJA</th><th style="width:13%;">TARGET</th><th style="width:33%;">KETERANGAN</th></tr></thead>
        <tbody>${t21Body}</tbody>
      </table>

      <div class="sub-head keep-next" data-toc-id="bab2-b"><span class="sub-ltr">B.</span><span>Capaian Kinerja</span></div>
      <p class="para-indent">Pengukuran capaian kinerja dilakukan dengan cara membandingkan antara target dengan realisasi indikator kinerja kegiatan.</p>
      <div class="num-item">
        <span class="num-lbl">1.</span>
        <div class="num-body">
          <div>Apabila semakin tinggi realisasi menunjukkan semakin tingginya kinerja atau semakin rendah realisasi menunjukkan makin rendahnya kinerja dengan rumus:</div>
          <div class="formula-box">
            Capaian Indikator Kinerja = <span class="frac"><span>Realisasi</span><span>Target</span></span> x 100%
          </div>
        </div>
      </div>
      <div class="num-item">
        <span class="num-lbl">2.</span>
        <div class="num-body">
          <div>Apabila semakin tinggi realisasi menunjukkan semakin rendahnya kinerja atau semakin rendah realisasi menunjukkan semakin tingginya kinerja, rumus:</div>
          <div class="formula-box">
            Capaian Indikator Kinerja = <span class="frac"><span>Target</span><span>Realisasi</span></span> x 100%
          </div>
        </div>
      </div>
      ${rumusEfisiensiHtml}

      <div class="sub-label keep-next">CAPAIAN INDIKATOR KINERJA</div>
      <p class="para-indent">Penilaian capaian kinerja untuk setiap indikator kinerja sasaran sesuai Permendagri Nomor 54 Tahun 2010, menggunakan interpretasi penilaian dengan pengukuran dengan skala ordinal yaitu:</p>
      <div class="tbl-cap keep-next" data-toc-id="tbl-2-2">Tabel 2. 2 Pengukuran dengan Skala Ordinal</div>
      <table class="doc-tbl">
        <thead><tr><th style="width:35%;">Skala Ordinal</th><th style="width:65%;">Predikat / Kategori</th></tr></thead>
        <tbody>${SKALA_ORDINAL_ROWS.map((r, idx) => `<tr data-row-group="ord-${idx}"><td style="text-align:center;">${htmlEscape(r.skala)}</td><td>${htmlEscape(r.predikat)}</td></tr>`).join('')}</tbody>
      </table>

      <p class="para-indent" style="margin-top:10px;">Adapun capaian kinerja ${htmlEscape(jabTitle)} ${htmlEscape(model.periodeLabel)} Tahun ${model.year} sebagaimana Tabel 2.3 di bawah ini:</p>
      <div class="tbl-cap keep-next" data-toc-id="tbl-2-3">Tabel 2. 3 Pengukuran Kinerja ${htmlEscape(jabTitle)} ${htmlEscape(model.periodeLabel)} Tahun ${model.year}</div>
      <table class="doc-tbl">
        <thead>
          <tr>
            <th style="width:5%;">No.</th>
            <th style="width:24%;">${htmlEscape(model.sasaranColumnHeader)}</th>
            <th style="width:27%;">Indikator Kinerja</th>
            <th style="width:11%;">Target Tahunan</th>
            <th style="width:11%;">Target ${htmlEscape(model.periodeShortCol)}</th>
            <th style="width:11%;">Realisasi ${htmlEscape(model.periodeShortCol)}</th>
            <th style="width:11%;">% Capaian</th>
          </tr>
        </thead>
        <tbody>
          ${t23Body}
          <tr class="total-row" data-row-group="mr-total">
            <td colspan="6" style="text-align:right;"><strong>Rata-rata Capaian</strong></td>
            <td style="text-align:center;"><strong>${htmlEscape(t23TotalHtmlText)}</strong></td>
          </tr>
        </tbody>
      </table>
      ${kinerjaSummaryHtmlPara}
      <p class="para-indent keep-next"><strong>Faktor Pendukung keberhasilan capaian kinerja pada ${htmlEscape(model.periodeLabel)} ini adalah sebagai berikut:</strong></p>
      ${renderNarrativeListHtml(model.faktorPendukung)}
      <p class="para-indent keep-next" style="margin-top:6px;"><strong>Faktor Penghambat capaian kinerja pada ${htmlEscape(model.periodeLabel)} ini adalah sebagai berikut:</strong></p>
      ${renderNarrativeListHtml(model.faktorPenghambat)}
      <p class="para-indent keep-next" style="margin-top:6px;"><strong>Upaya yang dilakukan guna mendukung capaian kinerja pada periode selanjutnya adalah sebagai berikut:</strong></p>
      ${renderNarrativeListHtml(model.upayaTindakLanjut)}
      ${budgetSectionHtml}
    </div>

    <div class="flow-chapter" data-num-style="arabic">
      <div class="bab-head keep-next" data-toc-id="bab3"><div>BAB III</div><div>PENUTUP</div></div>
      <div class="sub-head keep-next" data-toc-id="bab3-a"><span class="sub-ltr">A.</span><span>Kesimpulan</span></div>
      ${kesimpulanHtmlPara}
      <div class="sub-head keep-next" data-toc-id="bab3-b"><span class="sub-ltr">B.</span><span>Rekomendasi</span></div>
      <p class="para-indent keep-next">Berdasarkan kesimpulan di atas, maka yang dapat direkomendasikan untuk perbaikan perencanaan kinerja ${htmlEscape(jabTitle)} ${htmlEscape(model.periodeLabel)} Tahun ${model.year} adalah sebagai berikut:</p>
      ${renderNarrativeListHtml(model.rekomendasi)}
      ${renderAlignedSigHtml(true)}
    </div>
  </div>

  <script>
    (function paginateA4Sheets() {
      var root = document.getElementById('pages-root');
      var source = document.getElementById('flow-source');
      var footerHtml = ${JSON.stringify(footerTextHtml)};
      var romans = ['i','ii','iii','iv','v','vi','vii','viii','ix','x','xi','xii','xiii','xiv','xv'];
      var romanCount = 0;
      var arabicCount = 0;
      var tocMap = {};

      function makeSheet(numStyle) {
        var label = numStyle === 'roman'
          ? (romans[romanCount] || String(romanCount + 1))
          : String(arabicCount + 1);
        if (numStyle === 'roman') romanCount++; else arabicCount++;

        var sec = document.createElement('section');
        sec.className = 'a4-sheet';
        sec.dataset.pageLabel = label;
        var body = document.createElement('div');
        body.className = 'sheet-body';
        var ftr = document.createElement('div');
        ftr.className = 'doc-footer';
        ftr.innerHTML = '<div class="ftr-num">' + label + '</div><div class="ftr-text">' + footerHtml + '</div>';
        sec.appendChild(body);
        sec.appendChild(ftr);
        root.appendChild(sec);
        return { sec: sec, body: body, label: label };
      }

      function fits(body) {
        return body.scrollHeight <= body.clientHeight + 1;
      }

      function recordToc(el, pageLabel) {
        if (!el || !el.querySelectorAll) return;
        if (el.dataset && el.dataset.tocId && !tocMap[el.dataset.tocId]) {
          tocMap[el.dataset.tocId] = pageLabel;
        }
        var nested = el.querySelectorAll('[data-toc-id]');
        for (var i = 0; i < nested.length; i++) {
          var id = nested[i].dataset.tocId;
          if (id && !tocMap[id]) tocMap[id] = pageLabel;
        }
      }

      function popTrailingKeepNext(body) {
        var popped = [];
        while (body.lastElementChild && body.lastElementChild.classList.contains('keep-next') && body.children.length > 1) {
          var k = body.lastElementChild;
          body.removeChild(k);
          popped.unshift(k);
        }
        return popped;
      }

      function groupTableRows(tbody) {
        var groups = [];
        var rows = Array.prototype.slice.call(tbody.children);
        rows.forEach(function (tr) {
          var gid = tr.getAttribute('data-row-group') || '';
          var last = groups[groups.length - 1];
          if (gid && last && last.gid === gid) {
            last.rows.push(tr);
          } else {
            groups.push({ gid: gid, rows: [tr] });
          }
        });
        return groups;
      }

      function placeTable(tbl, state, numStyle) {
        state.body.appendChild(tbl);
        if (fits(state.body)) {
          recordToc(tbl, state.label);
          return state;
        }
        state.body.removeChild(tbl);

        var thead = tbl.querySelector('thead');
        var tbody = tbl.querySelector('tbody');
        if (!tbody) {
          var carried = popTrailingKeepNext(state.body);
          if (state.body.children.length > 0) state = makeSheet(numStyle);
          carried.forEach(function (c) { state.body.appendChild(c); recordToc(c, state.label); });
          state.body.appendChild(tbl);
          return state;
        }

        var rowGroups = groupTableRows(tbody);
        var idx = 0;
        while (idx < rowGroups.length) {
          var partTbl = tbl.cloneNode(false);
          if (thead) partTbl.appendChild(thead.cloneNode(true));
          var partBody = document.createElement('tbody');
          partTbl.appendChild(partBody);
          state.body.appendChild(partTbl);

          var addedOnThisPage = 0;
          while (idx < rowGroups.length) {
            var grp = rowGroups[idx];
            grp.rows.forEach(function (r) { partBody.appendChild(r); });
            if (!fits(state.body) && (addedOnThisPage > 0 || state.body.children.length > 1)) {
              grp.rows.forEach(function (r) { partBody.removeChild(r); });
              break;
            }
            addedOnThisPage++;
            idx++;
          }

          if (addedOnThisPage === 0) {
            state.body.removeChild(partTbl);
            var carriedCap = popTrailingKeepNext(state.body);
            state = makeSheet(numStyle);
            carriedCap.forEach(function (c) { state.body.appendChild(c); recordToc(c, state.label); });
          } else if (idx < rowGroups.length) {
            state = makeSheet(numStyle);
          }
        }
        return state;
      }

      var chapters = Array.prototype.slice.call(source.querySelectorAll('.flow-chapter'));
      chapters.forEach(function (ch) {
        var numStyle = ch.getAttribute('data-num-style') || 'arabic';
        var state = makeSheet(numStyle);
        var blocks = Array.prototype.slice.call(ch.children);
        blocks.forEach(function (blk) {
          if (blk.tagName === 'TABLE' && blk.classList.contains('doc-tbl')) {
            state = placeTable(blk, state, numStyle);
            return;
          }
          state.body.appendChild(blk);
          if (fits(state.body) || state.body.children.length === 1) {
            recordToc(blk, state.label);
            return;
          }
          state.body.removeChild(blk);
          var carried = popTrailingKeepNext(state.body);
          state = makeSheet(numStyle);
          carried.forEach(function (c) { state.body.appendChild(c); recordToc(c, state.label); });
          state.body.appendChild(blk);
          recordToc(blk, state.label);
        });
      });

      source.parentNode.removeChild(source);

      // Remove any trailing empty sheet so preview/PDF never ends with a blank page.
      while (root.lastElementChild) {
        var lastSheet = root.lastElementChild;
        if (lastSheet.classList && lastSheet.classList.contains('cover-sheet')) break;
        var lastBody = lastSheet.querySelector('.sheet-body');
        var hasContent = lastBody && (
          lastBody.querySelectorAll('table, svg, img').length > 0 ||
          (lastBody.textContent || '').trim().length > 0
        );
        if (hasContent) break;
        root.removeChild(lastSheet);
      }

      var refs = root.querySelectorAll('[data-toc-ref]');
      for (var r = 0; r < refs.length; r++) {
        var key = refs[r].getAttribute('data-toc-ref');
        if (key && tocMap[key]) refs[r].textContent = tocMap[key];
      }
      window.__lkjTocMap = tocMap;
      window.__lkjPageCount = root.querySelectorAll('.a4-sheet').length;
    })();
  </script>
</body>
</html>`;

  return html;
}

export function printDokumenLkjPdf(model: DokumenLkjModel): void {
  const html = buildDokumenLkjHtmlDocument(model, { previewMode: false });
  const win = window.open('', '_blank', 'width=1024,height=780');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  window.setTimeout(() => {
    win.print();
  }, 500);
}
