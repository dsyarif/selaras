/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DokumenRkoModel,
  formatRkoMoneyCell,
  formatRkoRupiah,
  RkoTableBlock,
} from './dokumenRkoData';
import {
  buildDocxParagraphXml,
  buildDocxRunXml,
  buildKopImageParagraphXml,
  buildWordPackageZip,
  DocxImageAsset,
  downloadDocxBytes,
  loadKopImageAsset,
  xmlEsc,
} from './docxHelper';

// F4 Landscape: 330mm x 210mm in twips (1 mm ~ 56.6929 twips)
const PAGE_W_TWIPS = 18711;
const PAGE_H_TWIPS = 11907;
const MARGIN_LR_TWIPS = 510;
const MARGIN_TB_TWIPS = 567;
const CONTENT_W_TWIPS = PAGE_W_TWIPS - MARGIN_LR_TWIPS * 2; // 17691

// Column widths proportional to print view:
// [15.5, 19.5, 9, 6, 6.5, 9.5, 6.25, 6.25, 6.25, 6.25, 9] = 100%
const RKO_COL_PERCENTS = [
  15.5, 19.5, 9, 6, 6.5, 9.5, 6.25, 6.25, 6.25, 6.25, 9,
];

function computeColWidths(percents: number[], totalWidth: number): number[] {
  const widths = percents.map((p) => Math.floor((totalWidth * p) / 100));
  const used = widths.reduce((a, b) => a + b, 0);
  if (widths.length > 0) {
    widths[1] = widths[1] + (totalWidth - used);
  }
  return widths;
}

const RKO_COL_WIDTHS = computeColWidths(RKO_COL_PERCENTS, CONTENT_W_TWIPS);

function getRkoBgHex(level: RkoTableBlock['level']): string {
  if (level === 'program') return 'FFF2CC';
  if (level === 'kegiatan') return 'D9EAD3';
  return 'FFFFFF';
}

function buildTableCell(params: {
  width: number;
  paragraphsXml: string;
  bgHex?: string;
  vMerge?: 'restart' | 'continue';
  vAlign?: 'top' | 'center';
  borders?: boolean;
  padLR?: number;
  padTB?: number;
}): string {
  const {
    width,
    paragraphsXml,
    bgHex,
    vMerge,
    vAlign = 'center',
    borders = true,
    padLR = 70,
    padTB = 45,
  } = params;

  const borderColor = '000000';
  const bdrStyle = borders
    ? `<w:tcBorders>
        <w:top w:val="single" w:sz="4" w:space="0" w:color="${borderColor}"/>
        <w:left w:val="single" w:sz="4" w:space="0" w:color="${borderColor}"/>
        <w:bottom w:val="single" w:sz="4" w:space="0" w:color="${borderColor}"/>
        <w:right w:val="single" w:sz="4" w:space="0" w:color="${borderColor}"/>
      </w:tcBorders>`
    : `<w:tcBorders>
        <w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>
      </w:tcBorders>`;

  const shdXml = bgHex
    ? `<w:shd w:val="clear" w:color="auto" w:fill="${bgHex}"/>`
    : '';
  const vMergeXml =
    vMerge === 'restart'
      ? '<w:vMerge w:val="restart"/>'
      : vMerge === 'continue'
      ? '<w:vMerge/>'
      : '';

  return `<w:tc>
    <w:tcPr>
      <w:tcW w:w="${width}" w:type="dxa"/>
      ${vMergeXml}
      ${bdrStyle}
      ${shdXml}
      <w:tcMar>
        <w:top w:w="${padTB}" w:type="dxa"/>
        <w:left w:w="${padLR}" w:type="dxa"/>
        <w:bottom w:w="${padTB}" w:type="dxa"/>
        <w:right w:w="${padLR}" w:type="dxa"/>
      </w:tcMar>
      <w:vAlign w:val="${vAlign}"/>
    </w:tcPr>
    ${paragraphsXml}
  </w:tc>`;
}

function buildTextCell(params: {
  width: number;
  text: string;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  sizeHalfPt?: number;
  bgHex?: string;
  vMerge?: 'restart' | 'continue';
}): string {
  const {
    width,
    text,
    bold = false,
    align = 'left',
    sizeHalfPt = 14,
    bgHex,
    vMerge,
  } = params;
  const run = buildDocxRunXml(text, { bold, sizeHalfPt });
  const p = buildDocxParagraphXml(run, {
    align,
    spaceBefore: 0,
    spaceAfter: 0,
    lineSpacing: 220,
  });
  return buildTableCell({
    width,
    paragraphsXml: p,
    bgHex,
    vMerge,
  });
}

function buildStackedCell(params: {
  width: number;
  lines: string[];
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  sizeHalfPt?: number;
  bgHex?: string;
  vMerge?: 'restart' | 'continue';
}): string {
  const {
    width,
    lines,
    bold = false,
    align = 'left',
    sizeHalfPt = 14,
    bgHex,
    vMerge,
  } = params;
  const cleanLines = lines.length > 0 ? lines : ['-'];
  const paragraphsXml = cleanLines
    .map((line, idx) =>
      buildDocxParagraphXml(buildDocxRunXml(line, { bold, sizeHalfPt }), {
        align,
        spaceBefore: idx > 0 ? 40 : 0,
        spaceAfter: 0,
        lineSpacing: 220,
      })
    )
    .join('');

  return buildTableCell({
    width,
    paragraphsXml,
    bgHex,
    vMerge,
  });
}

function buildRkoHeaderRows(): string {
  const headers = [
    'PROGRAM/KEGIATAN/SUB KEGIATAN',
    'INDIKATOR KINERJA',
    'ANGGARAN',
    'SUMBER ANGGARAN',
    'TARGET FISIK TAHUNAN',
    'JENIS TARGET',
    'TRIWULAN I',
    'TRIWULAN II',
    'TRIWULAN III',
    'TRIWULAN IV',
    'PENANGGUNG JAWAB',
  ];

  const row1Cells = headers
    .map((h, idx) =>
      buildTextCell({
        width: RKO_COL_WIDTHS[idx],
        text: h,
        bold: true,
        align: 'center',
        sizeHalfPt: 13,
        bgHex: 'C9C9C9',
      })
    )
    .join('');

  const row2Cells = headers
    .map((_, idx) =>
      buildTextCell({
        width: RKO_COL_WIDTHS[idx],
        text: String(idx + 1),
        bold: true,
        align: 'center',
        sizeHalfPt: 13,
        bgHex: 'D9D9D9',
      })
    )
    .join('');

  return [
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${row1Cells}</w:tr>`,
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${row2Cells}</w:tr>`,
  ].join('');
}

function buildRkoBlockRows(block: RkoTableBlock): string {
  // Program & Kegiatan bold, Sub Kegiatan normal (zero bold on white rows)
  const isBold = block.level === 'program' || block.level === 'kegiatan';
  const bg = getRkoBgHex(block.level);

  const indLines = block.indicators.map((i) => i.indikator);
  const targetLines = block.indicators.map((i) => i.targetFisikTahunan);
  const pjLines =
    block.penanggungJawabLines.length > 0 ? block.penanggungJawabLines : ['-'];

  const row0Cells = [
    buildTextCell({
      width: RKO_COL_WIDTHS[0],
      text: block.nama,
      bold: isBold,
      align: 'left',
      bgHex: bg,
      vMerge: 'restart',
    }),
    buildStackedCell({
      width: RKO_COL_WIDTHS[1],
      lines: indLines,
      bold: isBold,
      align: 'left',
      bgHex: bg,
      vMerge: 'restart',
    }),
    buildTextCell({
      width: RKO_COL_WIDTHS[2],
      text: formatRkoRupiah(block.anggaran),
      bold: isBold,
      align: 'right',
      bgHex: bg,
      vMerge: 'restart',
    }),
    buildTextCell({
      width: RKO_COL_WIDTHS[3],
      text: block.sumberAnggaran,
      bold: isBold,
      align: 'center',
      bgHex: bg,
      vMerge: 'restart',
    }),
    buildStackedCell({
      width: RKO_COL_WIDTHS[4],
      lines: targetLines,
      bold: isBold,
      align: 'center',
      bgHex: bg,
      vMerge: 'restart',
    }),
    buildTextCell({
      width: RKO_COL_WIDTHS[5],
      text: 'Target Fisik',
      bold: isBold,
      align: 'left',
      bgHex: bg,
    }),
    ...[0, 1, 2, 3].map((qIdx) =>
      buildStackedCell({
        width: RKO_COL_WIDTHS[6 + qIdx],
        lines: block.indicators.map((i) => i.fisikTw[qIdx]),
        bold: isBold,
        align: 'right',
        bgHex: bg,
      })
    ),
    buildStackedCell({
      width: RKO_COL_WIDTHS[10],
      lines: pjLines,
      bold: isBold,
      align: 'center',
      bgHex: bg,
      vMerge: 'restart',
    }),
  ].join('');

  const continueCols0To4 = [0, 1, 2, 3, 4]
    .map((colIdx) =>
      buildTextCell({
        width: RKO_COL_WIDTHS[colIdx],
        text: '',
        bgHex: bg,
        vMerge: 'continue',
      })
    )
    .join('');

  const continueCol10 = buildTextCell({
    width: RKO_COL_WIDTHS[10],
    text: '',
    bgHex: bg,
    vMerge: 'continue',
  });

  const row1Cells = [
    continueCols0To4,
    buildTextCell({
      width: RKO_COL_WIDTHS[5],
      text: 'Target Keuangan',
      bold: isBold,
      align: 'left',
      bgHex: bg,
    }),
    ...[0, 1, 2, 3].map((qIdx) =>
      buildTextCell({
        width: RKO_COL_WIDTHS[6 + qIdx],
        text: formatRkoMoneyCell(block.keuanganTw[qIdx]),
        bold: isBold,
        align: 'right',
        bgHex: bg,
      })
    ),
    continueCol10,
  ].join('');

  const row2Cells = [
    continueCols0To4,
    buildTextCell({
      width: RKO_COL_WIDTHS[5],
      text: 'Target Fisik Akumulatif',
      bold: isBold,
      align: 'left',
      bgHex: bg,
    }),
    ...[0, 1, 2, 3].map((qIdx) =>
      buildStackedCell({
        width: RKO_COL_WIDTHS[6 + qIdx],
        lines: block.indicators.map((i) => i.fisikAkumTw[qIdx]),
        bold: isBold,
        align: 'right',
        bgHex: bg,
      })
    ),
    continueCol10,
  ].join('');

  const row3Cells = [
    continueCols0To4,
    buildTextCell({
      width: RKO_COL_WIDTHS[5],
      text: 'Target Keuangan Akumulatif',
      bold: isBold,
      align: 'left',
      bgHex: bg,
    }),
    ...[0, 1, 2, 3].map((qIdx) =>
      buildTextCell({
        width: RKO_COL_WIDTHS[6 + qIdx],
        text: formatRkoMoneyCell(block.keuanganAkumTw[qIdx]),
        bold: isBold,
        align: 'right',
        bgHex: bg,
      })
    ),
    continueCol10,
  ].join('');

  return [
    `<w:tr><w:trPr><w:cantSplit/></w:trPr>${row0Cells}</w:tr>`,
    `<w:tr><w:trPr><w:cantSplit/></w:trPr>${row1Cells}</w:tr>`,
    `<w:tr><w:trPr><w:cantSplit/></w:trPr>${row2Cells}</w:tr>`,
    `<w:tr><w:trPr><w:cantSplit/></w:trPr>${row3Cells}</w:tr>`,
  ].join('');
}

function buildRkoSignatureXml(model: DokumenRkoModel): string {
  const sigAlign: 'left' | 'center' =
    model.ttdAlign === 'left' ? 'left' : 'center';
  const leftSpacerW = Math.round(CONTENT_W_TWIPS * 0.66);
  const sigBoxW = CONTENT_W_TWIPS - leftSpacerW;

  const anchorText = model.includeAnchor ? model.anchorTte : '';
  const sigParagraphs = [
    buildDocxParagraphXml(
      buildDocxRunXml(model.signatory.jabatanUpper, {
        bold: true,
        sizeHalfPt: 17,
      }),
      { align: sigAlign, spaceAfter: 60 }
    ),
    buildDocxParagraphXml(
      buildDocxRunXml(anchorText, { sizeHalfPt: 16, font: 'Courier New' }),
      { align: sigAlign, spaceBefore: 360, spaceAfter: 360 }
    ),
    buildDocxParagraphXml(
      buildDocxRunXml(model.signatory.nama, {
        bold: true,
        underline: true,
        sizeHalfPt: 17,
      }),
      { align: sigAlign, spaceAfter: 20 }
    ),
    buildDocxParagraphXml(
      buildDocxRunXml(model.signatory.pangkatClean, { sizeHalfPt: 16 }),
      { align: sigAlign, spaceAfter: 20 }
    ),
    ...(model.signatory.nip
      ? [
          buildDocxParagraphXml(
            buildDocxRunXml(`NIP: ${model.signatory.nip}`, {
              sizeHalfPt: 16,
            }),
            { align: sigAlign }
          ),
        ]
      : []),
  ].join('');

  return [
    buildDocxParagraphXml(buildDocxRunXml('', { sizeHalfPt: 10 }), {
      spaceBefore: 120,
      spaceAfter: 0,
    }),
    '<w:tbl>',
    '<w:tblPr>',
    `<w:tblW w:w="${CONTENT_W_TWIPS}" w:type="dxa"/>`,
    '<w:tblLayout w:type="fixed"/>',
    '<w:tblBorders><w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/></w:tblBorders>',
    '</w:tblPr>',
    `<w:tblGrid><w:gridCol w:w="${leftSpacerW}"/><w:gridCol w:w="${sigBoxW}"/></w:tblGrid>`,
    '<w:tr><w:trPr><w:cantSplit/></w:trPr>',
    buildTableCell({
      width: leftSpacerW,
      paragraphsXml: buildDocxParagraphXml(buildDocxRunXml('', { sizeHalfPt: 12 })),
      borders: false,
    }),
    buildTableCell({
      width: sigBoxW,
      paragraphsXml: sigParagraphs,
      borders: false,
      vAlign: 'top',
    }),
    '</w:tr>',
    '</w:tbl>',
  ].join('');
}

export function buildDokumenRkoDocxBytes(
  model: DokumenRkoModel,
  kopAsset?: DocxImageAsset | null
): Uint8Array {
  const parts: string[] = [];

  if (kopAsset) {
    parts.push(
      buildKopImageParagraphXml('rIdKop1', CONTENT_W_TWIPS, kopAsset)
    );
  }

  parts.push(
    buildDocxParagraphXml(
      buildDocxRunXml(model.titleLine1, { bold: true, sizeHalfPt: 19 }),
      { align: 'center', spaceBefore: 40, spaceAfter: 20 }
    ),
    buildDocxParagraphXml(
      buildDocxRunXml(model.titleLine2, { bold: true, sizeHalfPt: 18 }),
      { align: 'center', spaceBefore: 0, spaceAfter: 120 }
    )
  );

  const gridColsXml = RKO_COL_WIDTHS.map((w) => `<w:gridCol w:w="${w}"/>`).join('');

  const bodyRowsXml =
    model.blocks.length === 0
      ? `<w:tr><w:tc><w:tcPr><w:tcW w:w="${CONTENT_W_TWIPS}" w:type="dxa"/><w:gridSpan w:val="11"/><w:tcBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tcBorders></w:tcPr>${buildDocxParagraphXml(
          buildDocxRunXml(
            'Belum ada data Renja atau Angkas aktif untuk tahun dan tahapan ini.',
            { sizeHalfPt: 15 }
          ),
          { align: 'center', spaceBefore: 100, spaceAfter: 100 }
        )}</w:tc></w:tr>`
      : model.blocks.map((b) => buildRkoBlockRows(b)).join('');

  const totalRowCells = [
    buildTableCell({
      width: RKO_COL_WIDTHS[0] + RKO_COL_WIDTHS[1],
      paragraphsXml: buildDocxParagraphXml(
        buildDocxRunXml('TOTAL ANGGARAN', { bold: true, sizeHalfPt: 15 }),
        { align: 'right' }
      ),
      bgHex: 'F3F4F6',
    }).replace(
      '<w:tcPr>',
      '<w:tcPr><w:gridSpan w:val="2"/>'
    ),
    buildTextCell({
      width: RKO_COL_WIDTHS[2],
      text: formatRkoRupiah(model.totalAnggaran),
      bold: true,
      align: 'right',
      sizeHalfPt: 15,
      bgHex: 'F3F4F6',
    }),
    buildTableCell({
      width: RKO_COL_WIDTHS.slice(3).reduce((a, b) => a + b, 0),
      paragraphsXml: buildDocxParagraphXml(
        buildDocxRunXml(
          `Sumber Anggaran: ${xmlEsc(model.sumberDanaList.join(', '))}`,
          { bold: true, sizeHalfPt: 14 }
        ),
        { align: 'left' }
      ),
      bgHex: 'F3F4F6',
    }).replace(
      '<w:tcPr>',
      '<w:tcPr><w:gridSpan w:val="8"/>'
    ),
  ].join('');

  parts.push(
    '<w:tbl>',
    '<w:tblPr>',
    `<w:tblW w:w="${CONTENT_W_TWIPS}" w:type="dxa"/>`,
    '<w:tblLayout w:type="fixed"/>',
    '</w:tblPr>',
    `<w:tblGrid>${gridColsXml}</w:tblGrid>`,
    buildRkoHeaderRows(),
    bodyRowsXml,
    `<w:tr><w:trPr><w:cantSplit/></w:trPr>${totalRowCells}</w:tr>`,
    '</w:tbl>',
    buildRkoSignatureXml(model),
    `<w:sectPr>
      <w:pgSz w:w="${PAGE_W_TWIPS}" w:h="${PAGE_H_TWIPS}" w:orient="landscape"/>
      <w:pgMar w:top="${MARGIN_TB_TWIPS}" w:right="${MARGIN_LR_TWIPS}" w:bottom="${MARGIN_TB_TWIPS}" w:left="${MARGIN_LR_TWIPS}" w:header="360" w:footer="360" w:gutter="0"/>
    </w:sectPr>`
  );

  return buildWordPackageZip({
    bodyXml: parts.join(''),
    kopAsset,
  });
}

export async function downloadDokumenRkoDocx(
  model: DokumenRkoModel
): Promise<void> {
  const kopAsset = await loadKopImageAsset(model.kopImageUrl);
  const bytes = buildDokumenRkoDocxBytes(model, kopAsset);
  const safeTahapan = model.tahapan.toLowerCase();
  downloadDocxBytes(bytes, `RKO_${safeTahapan}_${model.year}.docx`);
}
