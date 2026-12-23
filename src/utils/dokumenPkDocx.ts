/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DokumenPkModel, formatRupiahPk } from './dokumenPkData';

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

// CRC-32 table untuk arsip ZIP (STORE / method 0) yang valid untuk Microsoft Word (.docx)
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
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // Version needed
    lv.setUint16(6, 0, true); // General purpose flag
    lv.setUint16(8, 0, true); // Compression method: 0 (STORE)
    lv.setUint16(10, 0, true); // Mod time
    lv.setUint16(12, 0x5421, true); // Mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // Extra length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory signature
    cv.setUint16(4, 20, true); // Version made by
    cv.setUint16(6, 20, true); // Version needed
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true); // STORE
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

  const totalLen = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalLen);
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

function wRun(
  text: string,
  opts?: { bold?: boolean; underline?: boolean; size?: number }
): string {
  const sz = opts?.size ?? 22; // 11pt (half-points)
  const rPr = [
    '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>',
    opts?.bold ? '<w:b/>' : '',
    opts?.underline ? '<w:u w:val="single"/>' : '',
    `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`,
  ].join('');
  return `<w:r><w:rPr>${rPr}</w:rPr><w:t xml:space="preserve">${xmlEscape(
    text
  )}</w:t></w:r>`;
}

function wPara(
  runsXml: string,
  opts?: {
    align?: 'left' | 'center' | 'right' | 'both';
    spaceBefore?: number;
    spaceAfter?: number;
    line?: number;
    indentLeft?: number;
    sectPr?: string;
  }
): string {
  const jc = opts?.align ? `<w:jc w:val="${opts.align}"/>` : '';
  const spacing = `<w:spacing w:before="${opts?.spaceBefore ?? 0}" w:after="${
    opts?.spaceAfter ?? 80
  }" w:line="${opts?.line ?? 276}" w:lineRule="auto"/>`;
  const ind = opts?.indentLeft
    ? `<w:ind w:left="${opts.indentLeft}"/>`
    : '';
  const sect = opts?.sectPr || '';
  return `<w:p><w:pPr>${jc}${spacing}${ind}${sect}</w:pPr>${runsXml}</w:p>`;
}

function buildMultilineTextRuns(
  text: string,
  opts?: { bold?: boolean; size?: number }
): string {
  const lines = String(text || '').split(/\r?\n/);
  return lines
    .map((line, i) => (i > 0 ? '<w:r><w:br/></w:r>' : '') + wRun(line, opts))
    .join('');
}

function buildLogoDrawingXml(): string {
  // 55px x 72px ~ 523875 x 685800 EMU (proporsional lambang Kota Pekalongan)
  const cx = 610000;
  const cy = 780000;
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="1" name="Logo Kota Pekalongan"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="logo.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdLogo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}

function buildBorderlessTableBorders(): string {
  return '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>';
}

function buildSolidTableBorders(): string {
  return '<w:tblBorders><w:top w:val="single" w:sz="6" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="6" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="6" w:space="0" w:color="000000"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tblBorders>';
}

// 3-row borderless table keeps left/right signer names aligned and reserves 1680 dxa (~3 cm) for TTE.
function buildSignatureBlockDocx(
  model: DokumenPkModel,
  totalWidthDxa: number,
  showPihakLabels: boolean
): string {
  const half = Math.floor(totalWidthDxa / 2);
  const rightW = totalWidthDxa - half;
  const pkTteRowHeight = 1680;
  const sigAlign: 'left' | 'center' =
    model.ttdAlign === 'left' ? 'left' : 'center';
  const sigCellMar =
    sigAlign === 'left'
      ? '<w:tcMar><w:left w:w="180" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar>'
      : '';

  const p2HeadLines: string[] = [
    wPara('', { align: sigAlign, spaceAfter: 40 }),
  ];
  if (showPihakLabels) {
    p2HeadLines.push(
      wPara(wRun('Pihak Kedua,', { bold: true, size: 21 }), {
        align: sigAlign,
        spaceAfter: 20,
      })
    );
  }
  p2HeadLines.push(
    wPara(wRun(model.pihakKedua.jabatan, { bold: true, size: 21 }), {
      align: sigAlign,
      spaceAfter: 0,
    })
  );

  const p1HeadLines: string[] = [
    wPara(
      wRun(`${model.kota}, ${model.tanggalFormatted}`, {
        bold: true,
        size: 21,
      }),
      { align: sigAlign, spaceAfter: 40 }
    ),
  ];
  if (showPihakLabels) {
    p1HeadLines.push(
      wPara(wRun('Pihak Pertama,', { bold: true, size: 21 }), {
        align: sigAlign,
        spaceAfter: 20,
      })
    );
  }
  p1HeadLines.push(
    wPara(wRun(model.pihakPertama.jabatan, { bold: true, size: 21 }), {
      align: sigAlign,
      spaceAfter: 0,
    })
  );

  const p2AnchorXml = wPara(
    model.includeAnchor
      ? wRun(model.anchorPihakKedua, { size: 20 })
      : wRun('', { size: 20 }),
    { align: sigAlign, spaceBefore: 0, spaceAfter: 0 }
  );
  const p1AnchorXml = wPara(
    model.includeAnchor
      ? wRun(model.anchorPihakPertama, { size: 20 })
      : wRun('', { size: 20 }),
    { align: sigAlign, spaceBefore: 0, spaceAfter: 0 }
  );

  const p2NameLines: string[] = [
    wPara(
      wRun(model.pihakKedua.nama.toUpperCase(), {
        bold: true,
        underline: true,
        size: 21,
      }),
      { align: sigAlign, spaceAfter: 20 }
    ),
  ];
  if (!model.pihakKedua.isWaliKota && model.pihakKedua.nip) {
    p2NameLines.push(
      wPara(wRun(`NIP. ${model.pihakKedua.nip}`, { bold: true, size: 20 }), {
        align: sigAlign,
        spaceAfter: 0,
      })
    );
  }

  const p1NameLines: string[] = [
    wPara(
      wRun(model.pihakPertama.nama.toUpperCase(), {
        bold: true,
        underline: true,
        size: 21,
      }),
      { align: sigAlign, spaceAfter: 20 }
    ),
  ];
  if (model.pihakPertama.nip) {
    p1NameLines.push(
      wPara(wRun(`NIP. ${model.pihakPertama.nip}`, { bold: true, size: 20 }), {
        align: sigAlign,
        spaceAfter: 0,
      })
    );
  }

  return `<w:tbl><w:tblPr><w:tblW w:w="${totalWidthDxa}" w:type="dxa"/>${buildBorderlessTableBorders()}</w:tblPr><w:tblGrid><w:gridCol w:w="${half}"/><w:gridCol w:w="${rightW}"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${half}" w:type="dxa"/>${sigCellMar}<w:vAlign w:val="top"/></w:tcPr>${p2HeadLines.join(
    ''
  )}</w:tc><w:tc><w:tcPr><w:tcW w:w="${rightW}" w:type="dxa"/>${sigCellMar}<w:vAlign w:val="top"/></w:tcPr>${p1HeadLines.join(
    ''
  )}</w:tc></w:tr><w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${pkTteRowHeight}" w:hRule="atLeast"/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${half}" w:type="dxa"/>${sigCellMar}<w:vAlign w:val="center"/></w:tcPr>${p2AnchorXml}</w:tc><w:tc><w:tcPr><w:tcW w:w="${rightW}" w:type="dxa"/>${sigCellMar}<w:vAlign w:val="center"/></w:tcPr>${p1AnchorXml}</w:tc></w:tr><w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${half}" w:type="dxa"/>${sigCellMar}<w:vAlign w:val="top"/></w:tcPr>${p2NameLines.join(
    ''
  )}</w:tc><w:tc><w:tcPr><w:tcW w:w="${rightW}" w:type="dxa"/>${sigCellMar}<w:vAlign w:val="top"/></w:tcPr>${p1NameLines.join(
    ''
  )}</w:tc></w:tr></w:tbl>`;
}

function buildIdentityTableDocx(party: { nama: string; jabatan: string }): string {
  const row = (label: string, val: string) =>
    `<w:tr><w:tc><w:tcPr><w:tcW w:w="900" w:type="dxa"/></w:tcPr>${wPara(
      '',
      { spaceAfter: 20 }
    )}</w:tc><w:tc><w:tcPr><w:tcW w:w="1300" w:type="dxa"/></w:tcPr>${wPara(
      wRun(label, { size: 22 }),
      { spaceAfter: 20 }
    )}</w:tc><w:tc><w:tcPr><w:tcW w:w="280" w:type="dxa"/></w:tcPr>${wPara(
      wRun(':', { size: 22 }),
      { spaceAfter: 20 }
    )}</w:tc><w:tc><w:tcPr><w:tcW w:w="7000" w:type="dxa"/></w:tcPr>${wPara(
      wRun(val, { bold: true, size: 22 }),
      { spaceAfter: 20 }
    )}</w:tc></w:tr>`;

  return `<w:tbl><w:tblPr><w:tblW w:w="9480" w:type="dxa"/>${buildBorderlessTableBorders()}</w:tblPr><w:tblGrid><w:gridCol w:w="900"/><w:gridCol w:w="1300"/><w:gridCol w:w="280"/><w:gridCol w:w="7000"/></w:tblGrid>${row(
    'Nama',
    party.nama.toUpperCase()
  )}${row('Jabatan', party.jabatan.toUpperCase())}</w:tbl>`;
}

function buildIndicatorTableDocx(model: DokumenPkModel): string {
  // Landscape usable width: 16838 - 2*900 = 15038 dxa
  const colWidths = [700, 3550, 3850, 1738, 5200];
  const totalW = colWidths.reduce((a, b) => a + b, 0);

  const cellPad =
    '<w:tcMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar>';
  const headerShade = '<w:shd w:val="clear" w:color="auto" w:fill="E5E7EB"/>';

  const makeHeaderCell = (text: string, width: number) =>
    `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${headerShade}${cellPad}<w:vAlign w:val="center"/></w:tcPr>${wPara(
      wRun(text, { bold: true, size: 20 }),
      { align: 'center', spaceAfter: 0 }
    )}</w:tc>`;

  const headerRow1 = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${[
    makeHeaderCell('NO.', colWidths[0]),
    makeHeaderCell(model.sasaranColumnHeader, colWidths[1]),
    makeHeaderCell('INDIKATOR KINERJA', colWidths[2]),
    makeHeaderCell('TARGET', colWidths[3]),
    makeHeaderCell('KETERANGAN', colWidths[4]),
  ].join('')}</w:tr>`;

  const headerRow2 = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${[
    '(1)',
    '(2)',
    '(3)',
    '(4)',
    '(5)',
  ]
    .map((num, idx) => makeHeaderCell(num, colWidths[idx]))
    .join('')}</w:tr>`;

  const bodyRows: string[] = [];

  if (model.sections.length === 0) {
    bodyRows.push(
      `<w:tr><w:tc><w:tcPr><w:tcW w:w="${totalW}" w:type="dxa"/><w:gridSpan w:val="5"/>${cellPad}</w:tcPr>${wPara(
        wRun('Belum ada indikator kinerja yang ditetapkan untuk pegawai ini.', {
          size: 20,
        }),
        { align: 'center', spaceAfter: 0 }
      )}</w:tc></w:tr>`
    );
  } else {
    model.sections.forEach((sec) => {
      if (sec.sectionTitle) {
        bodyRows.push(
          `<w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${totalW}" w:type="dxa"/><w:gridSpan w:val="5"/><w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/>${cellPad}</w:tcPr>${wPara(
            wRun(sec.sectionTitle, { bold: true, size: 20 }),
            { align: 'left', spaceAfter: 0 }
          )}</w:tc></w:tr>`
        );
      }

      sec.groups.forEach((grp) => {
        grp.items.forEach((item, itemIdx) => {
          const isFirst = itemIdx === 0;
          const vMerge =
            grp.items.length > 1
              ? isFirst
                ? '<w:vMerge w:val="restart"/>'
                : '<w:vMerge/>'
              : '';

          const ketParas = item.hideKeterangan
            ? wPara('', { spaceAfter: 0 })
            : [
                wPara(
                  wRun('Formulasi: ', { bold: true, size: 19 }) +
                    buildMultilineTextRuns(item.formulasi, { size: 19 }),
                  { spaceAfter: 40, line: 240 }
                ),
                wPara(
                  wRun('Tipe capaian: ', { bold: true, size: 19 }) +
                    wRun(item.tipeCapaian, { size: 19 }),
                  { spaceAfter: 40, line: 240 }
                ),
                wPara(
                  wRun('Sumber data: ', { bold: true, size: 19 }) +
                    wRun(item.sumberData, { size: 19 }),
                  { spaceAfter: 0, line: 240 }
                ),
              ].join('');

          bodyRows.push(
            `<w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${
              colWidths[0]
            }" w:type="dxa"/>${vMerge}${cellPad}</w:tcPr>${wPara(
              isFirst ? wRun(`${grp.no}`, { size: 20 }) : '',
              { align: 'center', spaceAfter: 0 }
            )}</w:tc><w:tc><w:tcPr><w:tcW w:w="${
              colWidths[1]
            }" w:type="dxa"/>${vMerge}${cellPad}</w:tcPr>${wPara(
              isFirst ? wRun(grp.sasaranLabel, { size: 20 }) : '',
              { align: 'left', spaceAfter: 0, line: 240 }
            )}</w:tc><w:tc><w:tcPr><w:tcW w:w="${
              colWidths[2]
            }" w:type="dxa"/>${cellPad}</w:tcPr>${wPara(
              wRun(item.indikator, { size: 20 }),
              { align: 'left', spaceAfter: 0, line: 240 }
            )}</w:tc><w:tc><w:tcPr><w:tcW w:w="${
              colWidths[3]
            }" w:type="dxa"/>${cellPad}</w:tcPr>${wPara(
              wRun(item.targetDisplay, { size: 20 }),
              { align: 'center', spaceAfter: 0 }
            )}</w:tc><w:tc><w:tcPr><w:tcW w:w="${
              colWidths[4]
            }" w:type="dxa"/>${cellPad}</w:tcPr>${ketParas}</w:tc></w:tr>`
          );
        });
      });
    });
  }

  return `<w:tbl><w:tblPr><w:tblW w:w="${totalW}" w:type="dxa"/>${buildSolidTableBorders()}</w:tblPr><w:tblGrid>${colWidths
    .map((w) => `<w:gridCol w:w="${w}"/>`)
    .join('')}</w:tblGrid>${headerRow1}${headerRow2}${bodyRows.join('')}</w:tbl>`;
}

function buildBudgetTableDocx(model: DokumenPkModel): string {
  if (!model.isStruktural || model.budgetItems.length === 0) return '';
  const colWidths = [9200, 3600, 2238];
  const totalW = colWidths.reduce((a, b) => a + b, 0);

  const headerRow = `<w:tr><w:tc><w:tcPr><w:tcW w:w="${colWidths[0]}" w:type="dxa"/></w:tcPr>${wPara(
    wRun(model.budgetColumnHeader, { bold: true, size: 20 }),
    { spaceAfter: 40 }
  )}</w:tc><w:tc><w:tcPr><w:tcW w:w="${colWidths[1]}" w:type="dxa"/></w:tcPr>${wPara(
    wRun('Anggaran', { bold: true, size: 20 }),
    { align: 'right', spaceAfter: 40 }
  )}</w:tc><w:tc><w:tcPr><w:tcW w:w="${colWidths[2]}" w:type="dxa"/></w:tcPr>${wPara(
    wRun('Keterangan', { bold: true, size: 20 }),
    { align: 'center', spaceAfter: 40 }
  )}</w:tc></w:tr>`;

  const rows = model.budgetItems
    .map(
      (b) =>
        `<w:tr><w:tc><w:tcPr><w:tcW w:w="${colWidths[0]}" w:type="dxa"/></w:tcPr>${wPara(
          wRun(`${b.no}. ${b.nama}`, { size: 20 }),
          { spaceAfter: 30, line: 240 }
        )}</w:tc><w:tc><w:tcPr><w:tcW w:w="${colWidths[1]}" w:type="dxa"/></w:tcPr>${wPara(
          wRun(formatRupiahPk(b.anggaran), { size: 20 }),
          { align: 'right', spaceAfter: 30 }
        )}</w:tc><w:tc><w:tcPr><w:tcW w:w="${colWidths[2]}" w:type="dxa"/></w:tcPr>${wPara(
          wRun(b.keterangan, { size: 20 }),
          { align: 'center', spaceAfter: 30 }
        )}</w:tc></w:tr>`
    )
    .join('');

  return (
    wPara('', { spaceBefore: 160, spaceAfter: 40 }) +
    `<w:tbl><w:tblPr><w:tblW w:w="${totalW}" w:type="dxa"/>${buildBorderlessTableBorders()}</w:tblPr><w:tblGrid>${colWidths
      .map((w) => `<w:gridCol w:w="${w}"/>`)
      .join('')}</w:tblGrid>${headerRow}${rows}</w:tbl>`
  );
}

/**
 * Menghasilkan byte file Microsoft Word (.docx) murni berformat OOXML:
 * - Bagian 1 (Halaman 1): A4 Portrait dengan Lambang Kota, Identitas Pihak I & II, Pernyataan, dan Anchor TTE
 * - Bagian 2 (Halaman 2+): A4 Landscape dengan Tabel Lampiran 5 Kolom, Tabel Anggaran Struktural, dan Blok TTD
 */
export function generateDokumenPkDocxBytes(
  model: DokumenPkModel,
  logoPngBytes?: Uint8Array | null
): Uint8Array {
  const hasLogo = Boolean(logoPngBytes && logoPngBytes.length > 0);

  // Kertas ISO A4 resmi (w:code="9"): Portrait 210x297mm (11906x16838 dxa), Landscape 297x210mm (16838x11906 dxa)
  const portraitSectPr =
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838" w:code="9"/><w:pgMar w:top="1080" w:right="1200" w:bottom="1080" w:left="1200" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>';
  const landscapeSectPr =
    '<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape" w:code="9"/><w:pgMar w:top="850" w:right="900" w:bottom="850" w:left="900" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>';

  const page1Xml = [
    hasLogo
      ? wPara(buildLogoDrawingXml(), { align: 'center', spaceAfter: 160 })
      : '',
    wPara(wRun(model.title, { bold: true, size: 24 }), {
      align: 'center',
      spaceBefore: 60,
      spaceAfter: 240,
    }),
    wPara(
      wRun(
        'Dalam rangka mewujudkan manajemen pemerintahan yang efektif, transparan dan akuntabel serta berorientasi pada hasil, yang bertanda tangan di bawah ini:',
        { size: 22 }
      ),
      { align: 'both', spaceAfter: 140, line: 300 }
    ),
    buildIdentityTableDocx(model.pihakPertama),
    wPara(wRun('selanjutnya disebut pihak pertama', { size: 22 }), {
      spaceBefore: 60,
      spaceAfter: 100,
    }),
    buildIdentityTableDocx(model.pihakKedua),
    wPara(
      wRun('selaku atasan pihak pertama, selanjutnya disebut pihak kedua', {
        size: 22,
      }),
      { spaceBefore: 60, spaceAfter: 200 }
    ),
    wPara(
      wRun(
        'Pihak Pertama berjanji akan mewujudkan target kinerja yang seharusnya sesuai dengan lampiran perjanjian ini, dalam rangka mencapai target kinerja jangka menengah seperti yang telah ditetapkan dalam dokumen perencanaan. Keberhasilan dan kegagalan pencapaian kinerja tersebut menjadi tanggung jawab kami.',
        { size: 22 }
      ),
      { align: 'both', spaceAfter: 160, line: 300 }
    ),
    wPara(
      wRun(
        'Pihak Kedua akan melakukan supervisi yang diperlukan serta akan melakukan evaluasi terhadap capaian kinerja dari perjanjian ini dan mengambil tindakan yang diperlukan dalam rangka pemberian penghargaan dan sanksi.',
        { size: 22 }
      ),
      { align: 'both', spaceAfter: 320, line: 300 }
    ),
    buildSignatureBlockDocx(model, 9506, true),
    // Section break dari Portrait (Halaman 1) ke Landscape (Halaman 2+)
    wPara('', { spaceAfter: 0, sectPr: portraitSectPr }),
  ].join('');

  const page2Xml = [
    wPara(wRun(model.title, { bold: true, size: 23 }), {
      align: 'center',
      spaceAfter: 140,
    }),
    wPara(
      wRun(`Unit Kerja: ${model.unitKerja}`, { bold: true, size: 21 }),
      { align: 'left', spaceAfter: 120 }
    ),
    buildIndicatorTableDocx(model),
    buildBudgetTableDocx(model),
    wPara('', { spaceBefore: 240, spaceAfter: 0 }),
    buildSignatureBlockDocx(model, 15038, model.tingkatJabatanPk === 'kepala_opd'),
  ].join('');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
  <w:body>
    ${page1Xml}
    ${page2Xml}
    ${landscapeSectPr}
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${
    hasLogo
      ? '<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/>'
      : ''
  }
</Relationships>`;

  const encoder = new TextEncoder();
  const entries: ZipEntry[] = [
    { name: '[Content_Types].xml', data: encoder.encode(contentTypesXml) },
    { name: '_rels/.rels', data: encoder.encode(rootRelsXml) },
    { name: 'word/_rels/document.xml.rels', data: encoder.encode(docRelsXml) },
    { name: 'word/document.xml', data: encoder.encode(documentXml) },
  ];

  if (hasLogo && logoPngBytes) {
    entries.push({ name: 'word/media/logo.png', data: logoPngBytes });
  }

  return buildStoreZip(entries);
}

export async function downloadDokumenPkDocx(
  model: DokumenPkModel
): Promise<void> {
  let logoBytes: Uint8Array | null = null;
  try {
    const resp = await fetch('/logo-kota-pekalongan.png');
    if (resp.ok) {
      const buf = await resp.arrayBuffer();
      logoBytes = new Uint8Array(buf);
    }
  } catch {
    // Lanjutkan tanpa gambar jika aset tidak terjangkau
  }

  const docxBytes = generateDokumenPkDocxBytes(model, logoBytes);
  const blob = new Blob([docxBytes as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const safeName = model.pihakPertama.nama
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const tahapSlug = model.tahapan === 'Perubahan' ? 'Perubahan' : 'Penetapan';
  const fileName = `PK_${tahapSlug}_${model.year}_${safeName}.docx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Membuka jendela cetak / simpan PDF dengan orientasi A4 Portrait (Halaman 1)
 * dan A4 Landscape (Halaman 2+ Lampiran & Anggaran) menggunakan CSS @page named pages.
 */
export function printDokumenPkPdf(model: DokumenPkModel): void {
  const logoUrl = `${window.location.origin}/logo-kota-pekalongan.png`;
  const sigAlignCss = model.ttdAlign === 'left' ? 'left' : 'center';
  const sigCellPadStyle =
    model.ttdAlign === 'left' ? ' padding: 0 12px;' : '';

  const renderSigHtml = (showPihakLabel: boolean) => `
    <table class="sig-table">
      <tr>
        <td style="width:50%; text-align:${sigAlignCss};${sigCellPadStyle} vertical-align:top;">
          <div style="min-height:20px;">&nbsp;</div>
          ${showPihakLabel ? '<div class="bold">Pihak Kedua,</div>' : ''}
          <div class="bold">${htmlEscape(model.pihakKedua.jabatan)}</div>
        </td>
        <td style="width:50%; text-align:${sigAlignCss};${sigCellPadStyle} vertical-align:top;">
          <div class="bold">${htmlEscape(model.kota)}, ${htmlEscape(
            model.tanggalFormatted
          )}</div>
          ${showPihakLabel ? '<div class="bold">Pihak Pertama,</div>' : ''}
          <div class="bold">${htmlEscape(model.pihakPertama.jabatan)}</div>
        </td>
      </tr>
      <tr>
        <td class="anchor-space">${
          model.includeAnchor ? htmlEscape(model.anchorPihakKedua) : '&nbsp;'
        }</td>
        <td class="anchor-space">${
          model.includeAnchor ? htmlEscape(model.anchorPihakPertama) : '&nbsp;'
        }</td>
      </tr>
      <tr>
        <td style="width:50%; text-align:${sigAlignCss};${sigCellPadStyle} vertical-align:top;">
          <div class="bold underline">${htmlEscape(
            model.pihakKedua.nama.toUpperCase()
          )}</div>
          ${
            !model.pihakKedua.isWaliKota && model.pihakKedua.nip
              ? `<div class="bold">NIP. ${htmlEscape(model.pihakKedua.nip)}</div>`
              : ''
          }
        </td>
        <td style="width:50%; text-align:${sigAlignCss};${sigCellPadStyle} vertical-align:top;">
          <div class="bold underline">${htmlEscape(
            model.pihakPertama.nama.toUpperCase()
          )}</div>
          ${
            model.pihakPertama.nip
              ? `<div class="bold">NIP. ${htmlEscape(model.pihakPertama.nip)}</div>`
              : ''
          }
        </td>
      </tr>
    </table>`;

  const tableBodyHtml =
    model.sections.length === 0
      ? `<tr><td colspan="5" style="text-align:center; padding:16px;">Belum ada indikator kinerja untuk pegawai ini.</td></tr>`
      : model.sections
          .map((sec) => {
            const secHeader = sec.sectionTitle
              ? `<tr class="sec-row"><td colspan="5" class="bold">${htmlEscape(
                  sec.sectionTitle
                )}</td></tr>`
              : '';
            const rows = sec.groups
              .map((grp) =>
                grp.items
                  .map((item, idx) => {
                    const rowspanAttr =
                      grp.items.length > 1 ? ` rowspan="${grp.items.length}"` : '';
                    const firstCols =
                      idx === 0
                        ? `<td${rowspanAttr} style="text-align:center;">${grp.no}</td><td${rowspanAttr}>${htmlEscape(
                            grp.sasaranLabel
                          )}</td>`
                        : '';
                    const ketCellHtml = item.hideKeterangan
                      ? ''
                      : `<div><strong>Formulasi:</strong> ${htmlEscape(
                          item.formulasi
                        ).replace(/\n/g, '<br/>')}</div><div><strong>Tipe capaian:</strong> ${htmlEscape(
                          item.tipeCapaian
                        )}</div><div><strong>Sumber data:</strong> ${htmlEscape(
                          item.sumberData
                        )}</div>`;
                    return `<tr>${firstCols}<td>${htmlEscape(
                      item.indikator
                    )}</td><td style="text-align:center;">${htmlEscape(
                      item.targetDisplay
                    )}</td><td>${ketCellHtml}</td></tr>`;
                  })
                  .join('')
              )
              .join('');
            return secHeader + rows;
          })
          .join('');

  const budgetHtml =
    model.isStruktural && model.budgetItems.length > 0
      ? `<table class="budget-table">
          <thead>
            <tr>
              <th style="text-align:left; width:62%;">${htmlEscape(
                model.budgetColumnHeader
              )}</th>
              <th style="text-align:right; width:24%;">Anggaran</th>
              <th style="text-align:center; width:14%;">Keterangan</th>
            </tr>
          </thead>
          <tbody>
            ${model.budgetItems
              .map(
                (b) => `<tr>
                  <td>${b.no}. ${htmlEscape(b.nama)}</td>
                  <td style="text-align:right; white-space:nowrap;">${htmlEscape(
                    formatRupiahPk(b.anggaran)
                  )}</td>
                  <td style="text-align:center;">${htmlEscape(b.keterangan)}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : '';

  const fullHtml = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${htmlEscape(model.title)} - ${htmlEscape(model.pihakPertama.nama)}</title>
  <style>
    @page { size: A4; }
    @page pk-portrait { size: 210mm 297mm; margin: 18mm 20mm; }
    @page pk-landscape { size: 297mm 210mm; margin: 14mm 16mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 11pt; line-height: 1.5; }
    .page-portrait { page: pk-portrait; min-height: 258mm; break-after: page; }
    .page-landscape { page: pk-landscape; width: 100%; }
    .bold { font-weight: 700; }
    .underline { text-decoration: underline; }
    .logo-wrap { text-align: center; margin-bottom: 12px; }
    .logo-wrap img { height: 74px; width: auto; }
    .doc-title { text-align: center; font-weight: 700; font-size: 12pt; margin: 0 0 22px 0; letter-spacing: 0.2px; }
    .para { text-align: justify; margin: 0 0 14px 0; }
    .id-table { width: 100%; border-collapse: collapse; margin: 6px 0 8px 36px; }
    .id-table td { padding: 2px 4px; vertical-align: top; font-size: 11pt; }
    .sig-table { width: 100%; border-collapse: collapse; margin-top: 28px; break-inside: avoid; }
    .anchor-space { height: 108px; text-align: ${sigAlignCss};${sigCellPadStyle} vertical-align: middle; font-family: monospace; font-size: 10pt; color: #111; }
    .unit-kerja { font-weight: 700; font-size: 10.5pt; margin-bottom: 10px; }
    .pk-table { width: 100%; border-collapse: collapse; font-size: 9.8pt; line-height: 1.38; }
    .pk-table th, .pk-table td { border: 1px solid #000; padding: 6px 8px; vertical-align: top; }
    .pk-table thead th { background: #e5e7eb; text-align: center; font-weight: 700; }
    .pk-table tr.sec-row td { background: #f3f4f6; }
    .budget-table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 10pt; break-inside: avoid; }
    .budget-table th, .budget-table td { padding: 3px 6px; vertical-align: top; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <section class="page-portrait">
    <div class="logo-wrap"><img src="${logoUrl}" alt="Lambang Kota Pekalongan" /></div>
    <h1 class="doc-title">${htmlEscape(model.title)}</h1>
    <p class="para">Dalam rangka mewujudkan manajemen pemerintahan yang efektif, transparan dan akuntabel serta berorientasi pada hasil, yang bertanda tangan di bawah ini:</p>
    <table class="id-table">
      <tr><td style="width:90px;">Nama</td><td style="width:14px;">:</td><td class="bold">${htmlEscape(model.pihakPertama.nama.toUpperCase())}</td></tr>
      <tr><td>Jabatan</td><td>:</td><td class="bold">${htmlEscape(model.pihakPertama.jabatan.toUpperCase())}</td></tr>
    </table>
    <p style="margin:0 0 10px 0;">selanjutnya disebut pihak pertama</p>
    <table class="id-table">
      <tr><td style="width:90px;">Nama</td><td style="width:14px;">:</td><td class="bold">${htmlEscape(model.pihakKedua.nama.toUpperCase())}</td></tr>
      <tr><td>Jabatan</td><td>:</td><td class="bold">${htmlEscape(model.pihakKedua.jabatan.toUpperCase())}</td></tr>
    </table>
    <p style="margin:0 0 18px 0;">selaku atasan pihak pertama, selanjutnya disebut pihak kedua</p>
    <p class="para">Pihak Pertama berjanji akan mewujudkan target kinerja yang seharusnya sesuai dengan lampiran perjanjian ini, dalam rangka mencapai target kinerja jangka menengah seperti yang telah ditetapkan dalam dokumen perencanaan. Keberhasilan dan kegagalan pencapaian kinerja tersebut menjadi tanggung jawab kami.</p>
    <p class="para">Pihak Kedua akan melakukan supervisi yang diperlukan serta akan melakukan evaluasi terhadap capaian kinerja dari perjanjian ini dan mengambil tindakan yang diperlukan dalam rangka pemberian penghargaan dan sanksi.</p>
    ${renderSigHtml(true)}
  </section>

  <section class="page-landscape">
    <h2 class="doc-title" style="margin-bottom:14px;">${htmlEscape(model.title)}</h2>
    <div class="unit-kerja">Unit Kerja: ${htmlEscape(model.unitKerja)}</div>
    <table class="pk-table">
      <thead>
        <tr>
          <th style="width:5%;">NO.</th>
          <th style="width:24%;">${htmlEscape(model.sasaranColumnHeader)}</th>
          <th style="width:26%;">INDIKATOR KINERJA</th>
          <th style="width:12%;">TARGET</th>
          <th style="width:33%;">KETERANGAN</th>
        </tr>
        <tr>
          <th>(1)</th><th>(2)</th><th>(3)</th><th>(4)</th><th>(5)</th>
        </tr>
      </thead>
      <tbody>${tableBodyHtml}</tbody>
    </table>
    ${budgetHtml}
    ${renderSigHtml(model.tingkatJabatanPk === 'kepala_opd')}
  </section>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=1024,height=780');
  if (!win) return;
  win.document.open();
  win.document.write(fullHtml);
  win.document.close();
  win.focus();
  window.setTimeout(() => {
    win.print();
  }, 450);
}
