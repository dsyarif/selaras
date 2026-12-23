/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DokumenRktModel, RktTableRow } from './dokumenRktData';
import {
  buildDocxParagraphXml,
  buildDocxRunXml,
  buildKopImageParagraphXml,
  buildWordPackageZip,
  DocxImageAsset,
  downloadDocxBytes,
  loadKopImageAsset,
} from './docxHelper';

// F4 Landscape: 330mm x 210mm in twips
const PAGE_W_TWIPS = 18711;
const PAGE_H_TWIPS = 11907;
const MARGIN_LR_TWIPS = 510;
const MARGIN_TB_TWIPS = 567;
const CONTENT_W_TWIPS = PAGE_W_TWIPS - MARGIN_LR_TWIPS * 2; // 17691

// 8 columns matching print layout:
// [10.5, 12.5, 10.5, 12.5, 12, 15, 12, 15] = 100%
const RKT_COL_PERCENTS = [10.5, 12.5, 10.5, 12.5, 12, 15, 12, 15];

function computeColWidths(percents: number[], totalWidth: number): number[] {
  const widths = percents.map((p) => Math.floor((totalWidth * p) / 100));
  const used = widths.reduce((a, b) => a + b, 0);
  if (widths.length > 0) {
    widths[5] = (widths[5] ?? 0) + (totalWidth - used);
  }
  return widths;
}

const RKT_COL_WIDTHS = computeColWidths(RKT_COL_PERCENTS, CONTENT_W_TWIPS);

function buildRktCell(params: {
  width: number;
  paragraphsXml: string;
  bgHex?: string;
  gridSpan?: number;
  borders?: boolean;
  vAlign?: 'top' | 'center';
  padLR?: number;
  padTB?: number;
}): string {
  const {
    width,
    paragraphsXml,
    bgHex,
    gridSpan,
    borders = true,
    vAlign = 'top',
    padLR = 70,
    padTB = 55,
  } = params;

  const bdrXml = borders
    ? `<w:tcBorders>
        <w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/>
        <w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/>
        <w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/>
        <w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/>
      </w:tcBorders>`
    : `<w:tcBorders>
        <w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>
        <w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>
      </w:tcBorders>`;

  const gridSpanXml =
    gridSpan && gridSpan > 1 ? `<w:gridSpan w:val="${gridSpan}"/>` : '';
  const shdXml = bgHex
    ? `<w:shd w:val="clear" w:color="auto" w:fill="${bgHex}"/>`
    : '';

  return `<w:tc>
    <w:tcPr>
      <w:tcW w:w="${width}" w:type="dxa"/>
      ${gridSpanXml}
      ${bdrXml}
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
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  sizeHalfPt?: number;
  bgHex?: string;
  gridSpan?: number;
  vAlign?: 'top' | 'center';
}): string {
  const {
    width,
    text,
    bold = false,
    italic = false,
    align = 'left',
    sizeHalfPt = 15,
    bgHex,
    gridSpan,
    vAlign = 'top',
  } = params;
  const p = buildDocxParagraphXml(
    buildDocxRunXml(text, { bold, italic, sizeHalfPt }),
    { align, spaceBefore: 0, spaceAfter: 0, lineSpacing: 220 }
  );
  return buildRktCell({
    width,
    paragraphsXml: p,
    bgHex,
    gridSpan,
    vAlign,
  });
}

function buildIndicatorCell(
  width: number,
  show: boolean,
  nama: string,
  target: string
): string {
  if (!show || (!nama && !target)) {
    return buildTextCell({ width, text: '' });
  }
  const paragraphs = [
    buildDocxParagraphXml(buildDocxRunXml(nama, { sizeHalfPt: 15 }), {
      align: 'left',
      spaceAfter: 30,
      lineSpacing: 220,
    }),
    buildDocxParagraphXml(
      buildDocxRunXml(`Target : ${target}`, { bold: true, sizeHalfPt: 15 }),
      { align: 'left', spaceBefore: 0, spaceAfter: 0, lineSpacing: 220 }
    ),
  ].join('');
  return buildRktCell({ width, paragraphsXml: paragraphs, vAlign: 'top' });
}

function buildRktHeaderRows(): string {
  const groupTitles = [
    'TUJUAN',
    'SASARAN STRATEGIS',
    'PROGRAM',
    'KEGIATAN',
  ];
  const row1Cells = groupTitles
    .map((title, gIdx) =>
      buildTextCell({
        width: RKT_COL_WIDTHS[gIdx * 2] + RKT_COL_WIDTHS[gIdx * 2 + 1],
        text: title,
        bold: true,
        align: 'center',
        sizeHalfPt: 15,
        bgHex: 'F4CCCC',
        gridSpan: 2,
        vAlign: 'center',
      })
    )
    .join('');

  const subTitles = [
    'Uraian',
    'Indikator Tujuan dan Target',
    'Uraian',
    'Indikator Sasaran dan Target',
    'Uraian',
    'Indikator Program dan Target',
    'Uraian',
    'Indikator Kegiatan dan Target',
  ];
  const row2Cells = subTitles
    .map((lbl, idx) =>
      buildTextCell({
        width: RKT_COL_WIDTHS[idx],
        text: lbl,
        italic: true,
        align: 'center',
        sizeHalfPt: 14,
        bgHex: 'F4CCCC',
        vAlign: 'center',
      })
    )
    .join('');

  return [
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${row1Cells}</w:tr>`,
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${row2Cells}</w:tr>`,
  ].join('');
}

function buildRktDataRow(r: RktTableRow): string {
  const cells = [
    buildTextCell({
      width: RKT_COL_WIDTHS[0],
      text: r.showTujuan ? r.tujuanUraian : '',
    }),
    buildIndicatorCell(
      RKT_COL_WIDTHS[1],
      r.showIndTujuan,
      r.indTujuanNama,
      r.indTujuanTarget
    ),
    buildTextCell({
      width: RKT_COL_WIDTHS[2],
      text: r.showSasaran ? r.sasaranUraian : '',
    }),
    buildIndicatorCell(
      RKT_COL_WIDTHS[3],
      r.showIndSasaran,
      r.indSasaranNama,
      r.indSasaranTarget
    ),
    buildTextCell({
      width: RKT_COL_WIDTHS[4],
      text: r.showProgram ? r.programUraian : '',
    }),
    buildIndicatorCell(
      RKT_COL_WIDTHS[5],
      r.showIndProgram,
      r.indProgramNama,
      r.indProgramTarget
    ),
    buildTextCell({
      width: RKT_COL_WIDTHS[6],
      text: r.kegiatanUraian,
    }),
    buildIndicatorCell(
      RKT_COL_WIDTHS[7],
      true,
      r.indKegiatanNama,
      r.indKegiatanTarget
    ),
  ].join('');
  return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells}</w:tr>`;
}

function buildRktSignatureXml(model: DokumenRktModel): string {
  const sigAlign: 'left' | 'center' =
    model.ttdAlign === 'left' ? 'left' : 'center';
  const leftSpacerW = Math.round(CONTENT_W_TWIPS * 0.66);
  const sigBoxW = CONTENT_W_TWIPS - leftSpacerW;

  const anchorText = model.includeAnchor ? model.anchorTte : '';
  const sigParagraphs = [
    buildDocxParagraphXml(
      buildDocxRunXml(`${model.kota}, ${model.tanggalFormatted}`, {
        sizeHalfPt: 16,
      }),
      { align: sigAlign, spaceAfter: 20 }
    ),
    buildDocxParagraphXml(
      buildDocxRunXml(model.signatory.jabatan, { bold: true, sizeHalfPt: 16 }),
      { align: sigAlign, spaceAfter: 40 }
    ),
    buildDocxParagraphXml(
      buildDocxRunXml(anchorText, { sizeHalfPt: 15, font: 'Courier New' }),
      { align: sigAlign, spaceBefore: 360, spaceAfter: 360 }
    ),
    buildDocxParagraphXml(
      buildDocxRunXml(model.signatory.nama, {
        bold: true,
        underline: true,
        sizeHalfPt: 16,
      }),
      { align: sigAlign, spaceAfter: 20 }
    ),
    ...(model.signatory.nip
      ? [
          buildDocxParagraphXml(
            buildDocxRunXml(`NIP. ${model.signatory.nip}`, {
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
    buildRktCell({
      width: leftSpacerW,
      paragraphsXml: buildDocxParagraphXml(
        buildDocxRunXml('', { sizeHalfPt: 12 })
      ),
      borders: false,
    }),
    buildRktCell({
      width: sigBoxW,
      paragraphsXml: sigParagraphs,
      borders: false,
      vAlign: 'top',
    }),
    '</w:tr>',
    '</w:tbl>',
  ].join('');
}

export function buildDokumenRktDocxBytes(
  model: DokumenRktModel,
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
      { align: 'center', spaceBefore: 0, spaceAfter: 20 }
    ),
    buildDocxParagraphXml(
      buildDocxRunXml(model.titleLine3, { bold: true, sizeHalfPt: 18 }),
      { align: 'center', spaceBefore: 0, spaceAfter: 120 }
    )
  );

  const gridColsXml = RKT_COL_WIDTHS.map((w) => `<w:gridCol w:w="${w}"/>`).join('');

  const bodyRowsXml =
    model.rows.length === 0
      ? `<w:tr><w:trPr><w:cantSplit/></w:trPr>${buildTextCell({
          width: CONTENT_W_TWIPS,
          text: 'Belum ada data cascading Tujuan, Sasaran, Program, dan Kegiatan untuk tahun ini.',
          align: 'center',
          gridSpan: 8,
        })}</w:tr>`
      : model.rows.map(buildRktDataRow).join('');

  parts.push(
    '<w:tbl>',
    '<w:tblPr>',
    `<w:tblW w:w="${CONTENT_W_TWIPS}" w:type="dxa"/>`,
    '<w:tblLayout w:type="fixed"/>',
    '</w:tblPr>',
    `<w:tblGrid>${gridColsXml}</w:tblGrid>`,
    buildRktHeaderRows(),
    bodyRowsXml,
    '</w:tbl>',
    buildRktSignatureXml(model),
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

export async function downloadDokumenRktDocx(
  model: DokumenRktModel
): Promise<void> {
  const kopAsset = await loadKopImageAsset(model.kopImageUrl);
  const bytes = buildDokumenRktDocxBytes(model, kopAsset);
  downloadDocxBytes(bytes, `RKT_${model.year}.docx`);
}
