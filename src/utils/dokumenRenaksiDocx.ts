/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DokumenRenaksiModel,
  RenaksiCascadingRow,
  RenaksiTopTableRow,
} from './dokumenRenaksiData';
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

function computeColWidths(percents: number[], totalWidth: number): number[] {
  const widths = percents.map((p) => Math.floor((totalWidth * p) / 100));
  const used = widths.reduce((a, b) => a + b, 0);
  if (widths.length > 0) {
    widths[3] = (widths[3] ?? 0) + (totalWidth - used);
  }
  return widths;
}

// Tabel Tujuan & Sasaran: 10 kolom [4, 7, 20, 24, 8, 7.4, 7.4, 7.4, 7.4, 7.4] = 100%
const TOP_COL_WIDTHS = computeColWidths(
  [4, 7, 20, 24, 8, 7.4, 7.4, 7.4, 7.4, 7.4],
  CONTENT_W_TWIPS
);

// Tabel Cascading: 11 kolom [3.5, 9.5, 18, 25, 7, 5.5, 5, 5, 5, 5, 11.5] = 100%
const CAS_COL_WIDTHS = computeColWidths(
  [3.5, 9.5, 18, 25, 7, 5.5, 5, 5, 5, 5, 11.5],
  CONTENT_W_TWIPS
);

function getCasBgHex(level: RenaksiCascadingRow['level']): string {
  if (level === 'program') return 'FFF2CC';
  if (level === 'kegiatan') return 'D9EAD3';
  return 'FFFFFF';
}

function buildCell(params: {
  width: number;
  text: string;
  bold?: boolean;
  underline?: boolean;
  align?: 'left' | 'center' | 'right';
  sizeHalfPt?: number;
  bgHex?: string;
  vMerge?: 'restart' | 'continue';
  gridSpan?: number;
  borders?: boolean;
  vAlign?: 'top' | 'center';
  padLR?: number;
  padTB?: number;
  paragraphsXml?: string;
}): string {
  const {
    width,
    text,
    bold = false,
    underline = false,
    align = 'left',
    sizeHalfPt = 14,
    bgHex,
    vMerge,
    gridSpan,
    borders = true,
    vAlign = 'center',
    padLR = 70,
    padTB = 50,
    paragraphsXml,
  } = params;

  const bdr = borders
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
  const vMergeXml =
    vMerge === 'restart'
      ? '<w:vMerge w:val="restart"/>'
      : vMerge === 'continue'
      ? '<w:vMerge/>'
      : '';
  const shdXml = bgHex
    ? `<w:shd w:val="clear" w:color="auto" w:fill="${bgHex}"/>`
    : '';

  const content =
    paragraphsXml ||
    buildDocxParagraphXml(
      buildDocxRunXml(text, { bold, underline, sizeHalfPt }),
      {
        align,
        spaceBefore: 0,
        spaceAfter: 0,
        lineSpacing: 220,
      }
    );

  return `<w:tc>
    <w:tcPr>
      <w:tcW w:w="${width}" w:type="dxa"/>
      ${gridSpanXml}
      ${vMergeXml}
      ${bdr}
      ${shdXml}
      <w:tcMar>
        <w:top w:w="${padTB}" w:type="dxa"/>
        <w:left w:w="${padLR}" w:type="dxa"/>
        <w:bottom w:w="${padTB}" w:type="dxa"/>
        <w:right w:w="${padLR}" w:type="dxa"/>
      </w:tcMar>
      <w:vAlign w:val="${vAlign}"/>
    </w:tcPr>
    ${content}
  </w:tc>`;
}

function buildTopTableXml(
  rows: RenaksiTopTableRow[],
  entityColumnLabel: string,
  emptyLabel: string
): string {
  const hdrRow1 = [
    buildCell({
      width: TOP_COL_WIDTHS[0],
      text: 'No.',
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      vMerge: 'restart',
    }),
    buildCell({
      width: TOP_COL_WIDTHS[1],
      text: 'Kode',
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      vMerge: 'restart',
    }),
    buildCell({
      width: TOP_COL_WIDTHS[2],
      text: entityColumnLabel,
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      vMerge: 'restart',
    }),
    buildCell({
      width: TOP_COL_WIDTHS[3],
      text: 'Indikator Kinerja',
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      vMerge: 'restart',
    }),
    buildCell({
      width: TOP_COL_WIDTHS[4],
      text: 'Satuan',
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      vMerge: 'restart',
    }),
    buildCell({
      width: TOP_COL_WIDTHS.slice(5).reduce((a, b) => a + b, 0),
      text: 'Target',
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      gridSpan: 5,
    }),
  ].join('');

  const hdrRow2 = [
    ...[0, 1, 2, 3, 4].map((idx) =>
      buildCell({
        width: TOP_COL_WIDTHS[idx],
        text: '',
        bgHex: 'E5E7EB',
        vMerge: 'continue',
      })
    ),
    ...['Tahunan', 's.d TW I', 's.d TW II', 's.d TW III', 's.d TW IV'].map(
      (lbl, idx) =>
        buildCell({
          width: TOP_COL_WIDTHS[5 + idx],
          text: lbl,
          bold: true,
          align: 'center',
          sizeHalfPt: 14,
          bgHex: 'E5E7EB',
        })
    ),
  ].join('');

  const bodyXml =
    rows.length === 0
      ? `<w:tr><w:trPr><w:cantSplit/></w:trPr>${buildCell({
          width: CONTENT_W_TWIPS,
          text: emptyLabel,
          align: 'center',
          gridSpan: 10,
        })}</w:tr>`
      : rows
          .map((r) => {
            const isRestart = r.groupSize > 0;
            const cells = [
              buildCell({
                width: TOP_COL_WIDTHS[0],
                text: isRestart ? r.no : '',
                align: 'center',
                vMerge: isRestart ? 'restart' : 'continue',
              }),
              buildCell({
                width: TOP_COL_WIDTHS[1],
                text: isRestart ? r.kode : '',
                align: 'center',
                vMerge: isRestart ? 'restart' : 'continue',
              }),
              buildCell({
                width: TOP_COL_WIDTHS[2],
                text: isRestart ? r.nama : '',
                align: 'left',
                vMerge: isRestart ? 'restart' : 'continue',
              }),
              buildCell({
                width: TOP_COL_WIDTHS[3],
                text: r.indikator,
                align: 'left',
              }),
              buildCell({
                width: TOP_COL_WIDTHS[4],
                text: r.satuan,
                align: 'center',
              }),
              buildCell({
                width: TOP_COL_WIDTHS[5],
                text: r.targetTahunan,
                align: 'center',
              }),
              ...[0, 1, 2, 3].map((qIdx) =>
                buildCell({
                  width: TOP_COL_WIDTHS[6 + qIdx],
                  text: r.sdTw[qIdx],
                  align: 'center',
                })
              ),
            ].join('');
            return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells}</w:tr>`;
          })
          .join('');

  const gridCols = TOP_COL_WIDTHS.map((w) => `<w:gridCol w:w="${w}"/>`).join('');

  return [
    '<w:tbl>',
    `<w:tblPr><w:tblW w:w="${CONTENT_W_TWIPS}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr>`,
    `<w:tblGrid>${gridCols}</w:tblGrid>`,
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${hdrRow1}</w:tr>`,
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${hdrRow2}</w:tr>`,
    bodyXml,
    '</w:tbl>',
  ].join('');
}

function buildCascadingTableXml(rows: RenaksiCascadingRow[]): string {
  const hdrRow1 = [
    buildCell({
      width: CAS_COL_WIDTHS[0],
      text: 'No.',
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      vMerge: 'restart',
    }),
    buildCell({
      width: CAS_COL_WIDTHS[1],
      text: 'Kode',
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      vMerge: 'restart',
    }),
    buildCell({
      width: CAS_COL_WIDTHS[2],
      text: 'Program/ Kegiatan/ Sub Kegiatan',
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      vMerge: 'restart',
    }),
    buildCell({
      width: CAS_COL_WIDTHS[3],
      text: 'Indikator Kinerja',
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      vMerge: 'restart',
    }),
    buildCell({
      width: CAS_COL_WIDTHS[4],
      text: 'Satuan',
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      vMerge: 'restart',
    }),
    buildCell({
      width: CAS_COL_WIDTHS.slice(5, 10).reduce((a, b) => a + b, 0),
      text: 'Target',
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      gridSpan: 5,
    }),
    buildCell({
      width: CAS_COL_WIDTHS[10],
      text: 'Penanggung Jawab',
      bold: true,
      align: 'center',
      sizeHalfPt: 14,
      bgHex: 'E5E7EB',
      vMerge: 'restart',
    }),
  ].join('');

  const hdrRow2 = [
    ...[0, 1, 2, 3, 4].map((idx) =>
      buildCell({
        width: CAS_COL_WIDTHS[idx],
        text: '',
        bgHex: 'E5E7EB',
        vMerge: 'continue',
      })
    ),
    ...['Tahunan', 's.d TW I', 's.d TW II', 's.d TW III', 's.d TW IV'].map(
      (lbl, idx) =>
        buildCell({
          width: CAS_COL_WIDTHS[5 + idx],
          text: lbl,
          bold: true,
          align: 'center',
          sizeHalfPt: 14,
          bgHex: 'E5E7EB',
        })
    ),
    buildCell({
      width: CAS_COL_WIDTHS[10],
      text: '',
      bgHex: 'E5E7EB',
      vMerge: 'continue',
    }),
  ].join('');

  const bodyXml =
    rows.length === 0
      ? `<w:tr><w:trPr><w:cantSplit/></w:trPr>${buildCell({
          width: CONTENT_W_TWIPS,
          text: 'Belum ada data Program/Kegiatan/Sub Kegiatan aktif untuk tahapan dan tahun ini.',
          align: 'center',
          gridSpan: 11,
        })}</w:tr>`
      : rows
          .map((r) => {
            const bg = getCasBgHex(r.level);
            const isBold = r.level === 'program' || r.level === 'kegiatan';
            const cells = [
              buildCell({
                width: CAS_COL_WIDTHS[0],
                text: r.no,
                bold: isBold,
                align: 'center',
                bgHex: bg,
              }),
              buildCell({
                width: CAS_COL_WIDTHS[1],
                text: r.kode,
                bold: isBold,
                align: 'left',
                bgHex: bg,
              }),
              buildCell({
                width: CAS_COL_WIDTHS[2],
                text: r.nama,
                bold: isBold,
                align: 'left',
                bgHex: bg,
              }),
              buildCell({
                width: CAS_COL_WIDTHS[3],
                text: r.indikator,
                bold: isBold,
                align: 'left',
                bgHex: bg,
              }),
              buildCell({
                width: CAS_COL_WIDTHS[4],
                text: r.satuan,
                bold: isBold,
                align: 'center',
                bgHex: bg,
              }),
              buildCell({
                width: CAS_COL_WIDTHS[5],
                text: r.targetTahunan,
                bold: isBold,
                align: 'center',
                bgHex: bg,
              }),
              ...[0, 1, 2, 3].map((qIdx) =>
                buildCell({
                  width: CAS_COL_WIDTHS[6 + qIdx],
                  text: r.sdTw[qIdx],
                  bold: isBold,
                  align: 'center',
                  bgHex: bg,
                })
              ),
              buildCell({
                width: CAS_COL_WIDTHS[10],
                text: r.penanggungJawab,
                bold: isBold,
                align: 'center',
                bgHex: bg,
              }),
            ].join('');
            return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells}</w:tr>`;
          })
          .join('');

  const gridCols = CAS_COL_WIDTHS.map((w) => `<w:gridCol w:w="${w}"/>`).join('');

  return [
    '<w:tbl>',
    `<w:tblPr><w:tblW w:w="${CONTENT_W_TWIPS}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr>`,
    `<w:tblGrid>${gridCols}</w:tblGrid>`,
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${hdrRow1}</w:tr>`,
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${hdrRow2}</w:tr>`,
    bodyXml,
    '</w:tbl>',
  ].join('');
}

function buildRenaksiSignaturesXml(model: DokumenRenaksiModel): string {
  const sigAlign: 'left' | 'center' =
    model.ttdAlign === 'left' ? 'left' : 'center';
  const topSigs = model.topSignatories || [];
  const parts: string[] = [];

  parts.push(
    buildDocxParagraphXml(buildDocxRunXml('', { sizeHalfPt: 10 }), {
      spaceBefore: 160,
      spaceAfter: 0,
    })
  );

  if (topSigs.length > 0) {
    const colW = Math.floor(CONTENT_W_TWIPS / topSigs.length);
    const colWidths = topSigs.map((_, i) =>
      i === topSigs.length - 1
        ? CONTENT_W_TWIPS - colW * (topSigs.length - 1)
        : colW
    );
    const gridCols = colWidths.map((w) => `<w:gridCol w:w="${w}"/>`).join('');

    const rowJabatan = topSigs
      .map((s, idx) =>
        buildCell({
          width: colWidths[idx],
          text: s.jabatan,
          align: sigAlign,
          sizeHalfPt: 15,
          borders: false,
          vAlign: 'top',
          padLR: 40,
          padTB: 25,
        })
      )
      .join('');

    const rowAnchor = topSigs
      .map((s, idx) =>
        buildCell({
          width: colWidths[idx],
          text: model.includeAnchor ? s.anchorTte : '',
          align: sigAlign,
          sizeHalfPt: 15,
          borders: false,
          vAlign: 'center',
          padLR: 40,
          padTB: 40,
          paragraphsXml: buildDocxParagraphXml(
            buildDocxRunXml(model.includeAnchor ? s.anchorTte : '', {
              sizeHalfPt: 15,
              font: 'Courier New',
            }),
            { align: sigAlign, spaceBefore: 300, spaceAfter: 300 }
          ),
        })
      )
      .join('');

    const rowNama = topSigs
      .map((s, idx) =>
        buildCell({
          width: colWidths[idx],
          text: s.nama,
          bold: true,
          align: sigAlign,
          sizeHalfPt: 15,
          borders: false,
          vAlign: 'top',
          padLR: 40,
          padTB: 25,
        })
      )
      .join('');

    parts.push(
      '<w:tbl>',
      `<w:tblPr><w:tblW w:w="${CONTENT_W_TWIPS}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/></w:tblBorders></w:tblPr>`,
      `<w:tblGrid>${gridCols}</w:tblGrid>`,
      `<w:tr><w:trPr><w:cantSplit/></w:trPr>${rowJabatan}</w:tr>`,
      `<w:tr><w:trPr><w:cantSplit/></w:trPr>${rowAnchor}</w:tr>`,
      `<w:tr><w:trPr><w:cantSplit/></w:trPr>${rowNama}</w:tr>`,
      '</w:tbl>'
    );
  }

  // Tier 2: Kepala OPD Signatory centered block
  const sideSpacer = Math.round(CONTENT_W_TWIPS * 0.34);
  const centerBox = CONTENT_W_TWIPS - sideSpacer * 2;
  const kepalaParagraphs = [
    buildDocxParagraphXml(
      buildDocxRunXml(`${model.kota}, ${model.tanggalFormatted}`, {
        sizeHalfPt: 16,
      }),
      { align: sigAlign, spaceAfter: 20 }
    ),
    buildDocxParagraphXml(buildDocxRunXml('Mengetahui,', { sizeHalfPt: 16 }), {
      align: sigAlign,
      spaceAfter: 20,
    }),
    buildDocxParagraphXml(
      buildDocxRunXml(model.signatory.jabatan, { sizeHalfPt: 16 }),
      { align: sigAlign, spaceAfter: 40 }
    ),
    buildDocxParagraphXml(
      buildDocxRunXml(model.includeAnchor ? model.anchorTte : '', {
        sizeHalfPt: 15,
        font: 'Courier New',
      }),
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

  parts.push(
    buildDocxParagraphXml(buildDocxRunXml('', { sizeHalfPt: 10 }), {
      spaceBefore: 160,
      spaceAfter: 0,
    }),
    '<w:tbl>',
    `<w:tblPr><w:tblW w:w="${CONTENT_W_TWIPS}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/></w:tblBorders></w:tblPr>`,
    `<w:tblGrid><w:gridCol w:w="${sideSpacer}"/><w:gridCol w:w="${centerBox}"/><w:gridCol w:w="${sideSpacer}"/></w:tblGrid>`,
    '<w:tr><w:trPr><w:cantSplit/></w:trPr>',
    buildCell({ width: sideSpacer, text: '', borders: false }),
    buildCell({
      width: centerBox,
      text: '',
      borders: false,
      vAlign: 'top',
      paragraphsXml: kepalaParagraphs,
    }),
    buildCell({ width: sideSpacer, text: '', borders: false }),
    '</w:tr>',
    '</w:tbl>'
  );

  return parts.join('');
}

export function buildDokumenRenaksiDocxBytes(
  model: DokumenRenaksiModel,
  kopAsset?: DocxImageAsset | null
): Uint8Array {
  const parts: string[] = [];

  if (kopAsset) {
    parts.push(
      buildKopImageParagraphXml('rIdKop1', CONTENT_W_TWIPS, kopAsset)
    );
  } else {
    parts.push(
      buildDocxParagraphXml(
        buildDocxRunXml(model.kopSurat.pemdaLine, { bold: true, sizeHalfPt: 20 }),
        { align: 'center', spaceAfter: 20 }
      ),
      buildDocxParagraphXml(
        buildDocxRunXml(`${model.kopSurat.opdLine1} ${model.kopSurat.opdLine2}`, {
          bold: true,
          sizeHalfPt: 22,
        }),
        { align: 'center', spaceAfter: 20 }
      ),
      buildDocxParagraphXml(
        buildDocxRunXml(
          `${model.kopSurat.alamatLine} · ${model.kopSurat.kontakLine}`,
          { sizeHalfPt: 14 }
        ),
        { align: 'center', spaceAfter: 80 }
      )
    );
  }

  parts.push(
    buildDocxParagraphXml(
      buildDocxRunXml(model.title, { bold: true, sizeHalfPt: 20 }),
      { align: 'center', spaceBefore: 40, spaceAfter: 20 }
    ),
    buildDocxParagraphXml(
      buildDocxRunXml(model.unitKerjaSubtitle, { bold: true, sizeHalfPt: 18 }),
      { align: 'center', spaceBefore: 0, spaceAfter: 120 }
    ),
    buildTopTableXml(
      model.tujuanRows,
      'Tujuan',
      'Belum ada indikator Tujuan aktif.'
    ),
    buildDocxParagraphXml(buildDocxRunXml('', { sizeHalfPt: 10 }), {
      spaceBefore: 100,
      spaceAfter: 0,
    }),
    buildTopTableXml(
      model.sasaranRows,
      'Sasaran Strategis',
      'Belum ada indikator Sasaran Strategis aktif.'
    ),
    buildDocxParagraphXml(buildDocxRunXml('', { sizeHalfPt: 10 }), {
      spaceBefore: 120,
      spaceAfter: 0,
    }),
    buildCascadingTableXml(model.cascadingRows),
    buildRenaksiSignaturesXml(model),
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

export async function downloadDokumenRenaksiDocx(
  model: DokumenRenaksiModel
): Promise<void> {
  const kopAsset = await loadKopImageAsset(model.kopImageUrl);
  const bytes = buildDokumenRenaksiDocxBytes(model, kopAsset);
  const safeTahapan = model.tahapan.toLowerCase();
  downloadDocxBytes(bytes, `Renaksi_${safeTahapan}_${model.year}.docx`);
}
