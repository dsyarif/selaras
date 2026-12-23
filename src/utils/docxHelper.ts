/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ZipStoreEntry {
  name: string;
  data: Uint8Array;
}

export interface DocxImageAsset {
  bytes: Uint8Array;
  ext: 'png' | 'jpeg';
  mime: 'image/png' | 'image/jpeg';
  widthPx: number;
  heightPx: number;
}

export function xmlEsc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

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

export function createZipStore(entries: ZipStoreEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  entries.forEach((entry) => {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);
    const size = data.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + size;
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
  const out = new Uint8Array(totalLen);
  let ptr = 0;
  localParts.forEach((p) => {
    out.set(p, ptr);
    ptr += p.length;
  });
  centralParts.forEach((p) => {
    out.set(p, ptr);
    ptr += p.length;
  });
  out.set(eocd, ptr);
  return out;
}

export function downloadDocxBytes(bytes: Uint8Array, filename: string): void {
  const safeName = filename.toLowerCase().endsWith('.docx')
    ? filename
    : `${filename}.docx`;
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const binStr = atob(b64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}

export function parseImageDimensions(
  bytes: Uint8Array,
  ext: 'png' | 'jpeg'
): { widthPx: number; heightPx: number } {
  if (ext === 'png' && bytes.length >= 24) {
    // PNG IHDR width/height at offsets 16..23
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const w = dv.getUint32(16, false);
      const h = dv.getUint32(20, false);
      if (w > 0 && h > 0) return { widthPx: w, heightPx: h };
    }
  }

  if (ext === 'jpeg' && bytes.length >= 12) {
    let i = 2;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = bytes[i + 1];
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        const h = dv.getUint16(i + 5, false);
        const w = dv.getUint16(i + 7, false);
        if (w > 0 && h > 0) return { widthPx: w, heightPx: h };
        break;
      }
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x00) {
        i += 2;
        continue;
      }
      const segLen = dv.getUint16(i + 2, false);
      if (segLen < 2) break;
      i += 2 + segLen;
    }
  }

  return { widthPx: 1200, heightPx: 190 };
}

export async function loadKopImageAsset(
  kopImageUrl?: string
): Promise<DocxImageAsset | null> {
  if (!kopImageUrl || !kopImageUrl.trim()) return null;
  const trimmed = kopImageUrl.trim();

  if (trimmed.startsWith('data:image/')) {
    const match = /^data:image\/(png|jpeg|jpg);base64,(.+)$/i.exec(trimmed);
    if (!match) return null;
    const ext: 'png' | 'jpeg' =
      match[1].toLowerCase() === 'png' ? 'png' : 'jpeg';
    const bytes = decodeBase64ToBytes(match[2]);
    const dims = parseImageDimensions(bytes, ext);
    return {
      bytes,
      ext,
      mime: ext === 'png' ? 'image/png' : 'image/jpeg',
      ...dims,
    };
  }

  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return null;
  }

  try {
    const resp = await fetch(trimmed);
    if (!resp.ok) return null;
    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    const buf = new Uint8Array(await resp.arrayBuffer());
    const isJpg =
      contentType.includes('jpeg') ||
      contentType.includes('jpg') ||
      /\.jpe?g($|\?)/i.test(trimmed);
    const isPng =
      contentType.includes('png') || /\.png($|\?)/i.test(trimmed);
    if (!isPng && !isJpg) return null;
    const ext: 'png' | 'jpeg' = isPng ? 'png' : 'jpeg';
    const dims = parseImageDimensions(buf, ext);
    return {
      bytes: buf,
      ext,
      mime: ext === 'png' ? 'image/png' : 'image/jpeg',
      ...dims,
    };
  } catch {
    return null;
  }
}

export function buildDocxRunXml(
  text: string,
  opts?: {
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    sizeHalfPt?: number;
    color?: string;
    font?: string;
  }
): string {
  const font = opts?.font || 'Arial';
  const sz = opts?.sizeHalfPt ?? 16; // 8pt default
  const rPrParts: string[] = [
    `<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>`,
    `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`,
  ];
  if (opts?.bold) rPrParts.push('<w:b/><w:bCs/>');
  if (opts?.italic) rPrParts.push('<w:i/><w:iCs/>');
  if (opts?.underline) rPrParts.push('<w:u w:val="single"/>');
  if (opts?.color) rPrParts.push(`<w:color w:val="${opts.color}"/>`);

  const lines = String(text ?? '').split('\n');
  const inner = lines
    .map(
      (line, idx) =>
        `${idx > 0 ? '<w:br/>' : ''}<w:t xml:space="preserve">${xmlEsc(line)}</w:t>`
    )
    .join('');

  return `<w:r><w:rPr>${rPrParts.join('')}</w:rPr>${inner}</w:r>`;
}

export function buildDocxParagraphXml(
  runsXml: string,
  opts?: {
    align?: 'left' | 'center' | 'right' | 'both';
    spaceBefore?: number;
    spaceAfter?: number;
    lineSpacing?: number;
    keepNext?: boolean;
  }
): string {
  const pPrParts: string[] = [];
  if (opts?.align) pPrParts.push(`<w:jc w:val="${opts.align}"/>`);
  const sb = opts?.spaceBefore ?? 0;
  const sa = opts?.spaceAfter ?? 0;
  const ls = opts?.lineSpacing ?? 240;
  pPrParts.push(
    `<w:spacing w:before="${sb}" w:after="${sa}" w:line="${ls}" w:lineRule="auto"/>`
  );
  if (opts?.keepNext) pPrParts.push('<w:keepNext/>');

  return `<w:p><w:pPr>${pPrParts.join('')}</w:pPr>${runsXml}</w:p>`;
}

export function buildKopImageParagraphXml(
  rId: string,
  maxWidthTwips: number,
  asset: DocxImageAsset
): string {
  const widthEmu = Math.round(maxWidthTwips * 635);
  const ratio = asset.heightPx / Math.max(1, asset.widthPx);
  const heightEmu = Math.max(1, Math.round(widthEmu * ratio));

  return [
    '<w:p>',
    '<w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="100"/></w:pPr>',
    '<w:r><w:drawing>',
    '<wp:inline distT="0" distB="0" distL="0" distR="0">',
    `<wp:extent cx="${widthEmu}" cy="${heightEmu}"/>`,
    '<wp:effectExtent l="0" t="0" r="0" b="0"/>',
    '<wp:docPr id="1" name="KopSurat"/>',
    '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>',
    '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">',
    '<pic:pic>',
    '<pic:nvPicPr><pic:cNvPr id="1" name="KopSurat"/><pic:cNvPicPr/></pic:nvPicPr>',
    `<pic:blipFill><a:blip r:embed="${xmlEsc(rId)}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>`,
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${widthEmu}" cy="${heightEmu}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>`,
    '</pic:pic>',
    '</a:graphicData></a:graphic>',
    '</wp:inline>',
    '</w:drawing></w:r>',
    '</w:p>',
  ].join('');
}

export function buildWordPackageZip(params: {
  bodyXml: string;
  kopAsset?: DocxImageAsset | null;
}): Uint8Array {
  const encoder = new TextEncoder();
  const hasKop = Boolean(params.kopAsset);

  const documentXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">',
    '<w:body>',
    params.bodyXml,
    '</w:body>',
    '</w:document>',
  ].join('');

  const contentTypesXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    '<Default Extension="png" ContentType="image/png"/>',
    '<Default Extension="jpeg" ContentType="image/jpeg"/>',
    '<Default Extension="jpg" ContentType="image/jpeg"/>',
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>',
    '</Types>',
  ].join('');

  const rootRelsXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>',
    '</Relationships>',
  ].join('');

  const entries: ZipStoreEntry[] = [
    { name: '[Content_Types].xml', data: encoder.encode(contentTypesXml) },
    { name: '_rels/.rels', data: encoder.encode(rootRelsXml) },
    { name: 'word/document.xml', data: encoder.encode(documentXml) },
  ];

  if (hasKop && params.kopAsset) {
    const mediaPath = `media/kop.${params.kopAsset.ext}`;
    const docRelsXml = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
      `<Relationship Id="rIdKop1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${mediaPath}"/>`,
      '</Relationships>',
    ].join('');
    entries.push(
      { name: 'word/_rels/document.xml.rels', data: encoder.encode(docRelsXml) },
      { name: `word/${mediaPath}`, data: params.kopAsset.bytes }
    );
  }

  return createZipStore(entries);
}
