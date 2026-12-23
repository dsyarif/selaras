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

function htmlEscape(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getBlockRowBg(level: RkoTableBlock['level']): string {
  if (level === 'program') return '#FFF2CC';
  if (level === 'kegiatan') return '#D9EAD3';
  return '#FFFFFF';
}

export function renderRkoStackedValuesHtml(
  items: string[],
  bold = false
): string {
  return items
    .map(
      (txt) =>
        `<div class="rko-stack-item${bold ? ' bold' : ''}">${htmlEscape(
          txt
        )}</div>`
    )
    .join('');
}

export function buildRkoBlockTbodyHtml(block: RkoTableBlock): string {
  const isBoldLevel = block.level === 'program' || block.level === 'kegiatan';
  const bg = getBlockRowBg(block.level);
  const weightClass = isBoldLevel ? 'bold' : 'normal';
  const tdWeightCls = isBoldLevel ? ' bold' : ' normal';

  const indColHtml = block.indicators
    .map(
      (ind) =>
        `<div class="rko-stack-item${
          block.indicators.length > 1 ? ' rko-stack-spaced' : ''
        }">${htmlEscape(ind.indikator)}</div>`
    )
    .join('');

  const targetSatuanHtml = renderRkoStackedValuesHtml(
    block.indicators.map((i) => i.targetFisikTahunan),
    isBoldLevel
  );
  const pjHtml = block.penanggungJawabLines
    .map((line) => `<div class="rko-pj-item">${htmlEscape(line)}</div>`)
    .join('');

  const fisikTwCols = [0, 1, 2, 3]
    .map(
      (qIdx) =>
        `<td class="num-cell${tdWeightCls}" style="background:${bg};">${renderRkoStackedValuesHtml(
          block.indicators.map((i) => i.fisikTw[qIdx]),
          isBoldLevel
        )}</td>`
    )
    .join('');

  const keuTwCols = [0, 1, 2, 3]
    .map(
      (qIdx) =>
        `<td class="num-cell${tdWeightCls}" style="background:${bg};">${htmlEscape(
          formatRkoMoneyCell(block.keuanganTw[qIdx])
        )}</td>`
    )
    .join('');

  const fisikAkumCols = [0, 1, 2, 3]
    .map(
      (qIdx) =>
        `<td class="num-cell${tdWeightCls}" style="background:${bg};">${renderRkoStackedValuesHtml(
          block.indicators.map((i) => i.fisikAkumTw[qIdx]),
          isBoldLevel
        )}</td>`
    )
    .join('');

  const keuAkumCols = [0, 1, 2, 3]
    .map(
      (qIdx) =>
        `<td class="num-cell${tdWeightCls}" style="background:${bg};">${htmlEscape(
          formatRkoMoneyCell(block.keuanganAkumTw[qIdx])
        )}</td>`
    )
    .join('');

  return `<tbody class="rko-block">
    <tr style="background:${bg};">
      <td rowspan="4" class="${weightClass}" style="background:${bg};">${htmlEscape(
    block.nama
  )}</td>
      <td rowspan="4" class="${weightClass}" style="background:${bg}; white-space:pre-line;">${indColHtml}</td>
      <td rowspan="4" class="num-cell ${weightClass}" style="background:${bg}; white-space:nowrap;">${htmlEscape(
    formatRkoRupiah(block.anggaran)
  )}</td>
      <td rowspan="4" class="ctr-cell ${weightClass}" style="background:${bg};">${htmlEscape(
    block.sumberAnggaran
  )}</td>
      <td rowspan="4" class="ctr-cell ${weightClass}" style="background:${bg};">${targetSatuanHtml}</td>
      <td class="jenis-cell ${weightClass}" style="background:${bg};">Target Fisik</td>
      ${fisikTwCols}
      <td rowspan="4" class="ctr-cell ${weightClass}" style="background:${bg};">${pjHtml}</td>
    </tr>
    <tr style="background:${bg};">
      <td class="jenis-cell ${weightClass}" style="background:${bg};">Target Keuangan</td>
      ${keuTwCols}
    </tr>
    <tr style="background:${bg};">
      <td class="jenis-cell ${weightClass}" style="background:${bg};">Target Fisik Akumulatif</td>
      ${fisikAkumCols}
    </tr>
    <tr style="background:${bg};">
      <td class="jenis-cell ${weightClass}" style="background:${bg};">Target Keuangan Akumulatif</td>
      ${keuAkumCols}
    </tr>
  </tbody>`;
}

export function resolvePrintableKopUrl(kopUrl: string, origin = ''): string {
  const clean = String(kopUrl || '').trim() || '/kop-bkpsdm-pekalongan.png';
  if (
    clean.startsWith('data:') ||
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('blob:')
  ) {
    return clean;
  }
  if (origin) {
    return clean.startsWith('/') ? `${origin}${clean}` : `${origin}/${clean}`;
  }
  return clean;
}

export function buildDokumenRkoPrintHtml(
  model: DokumenRkoModel,
  kopUrlOverride?: string
): string {
  const sigAlignCss = model.ttdAlign === 'left' ? 'left' : 'center';
  const resolvedKopUrl = resolvePrintableKopUrl(
    kopUrlOverride || model.kopImageUrl
  );
  const blocksHtml =
    model.blocks.length === 0
      ? `<tbody><tr><td colspan="11" style="text-align:center; padding:18px;">Belum ada data Renja atau Angkas aktif untuk tahun dan tahapan ini.</td></tr></tbody>`
      : model.blocks.map((b) => buildRkoBlockTbodyHtml(b)).join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${htmlEscape(model.titleLine1)} - ${htmlEscape(model.titleLine2)}</title>
  <style>
    @page { size: 297mm 210mm; margin: 9mm 9mm 10mm 9mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; font-size: 7.4pt; line-height: 1.25; color: #000; background: #fff; }
    .rko-kop-wrap { width: 100%; margin: 0 0 6px 0; text-align: center; }
    .rko-kop-img { width: 100%; max-height: 82px; height: auto; object-fit: contain; display: block; margin: 0 auto; }
    .rko-title-wrap { text-align: center; margin: 0 0 8px 0; }
    .rko-title-1 { font-size: 9.5pt; font-weight: 700; letter-spacing: 0.2px; }
    .rko-title-2 { font-size: 9pt; font-weight: 700; margin-top: 1px; }
    table.rko-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    table.rko-table thead { display: table-header-group; }
    table.rko-table th, table.rko-table td { border: 1px solid #000; padding: 3px 4px; vertical-align: middle; word-wrap: break-word; overflow-wrap: break-word; }
    table.rko-table tr.hdr-row th { background: #C9C9C9; font-weight: 700; text-align: center; font-size: 7pt; }
    table.rko-table tr.num-hdr-row th { background: #D9D9D9; font-weight: 700; text-align: center; font-size: 7pt; padding: 2px 3px; }
    tbody.rko-block { break-inside: avoid; page-break-inside: avoid; }
    .bold { font-weight: 700; }
    .normal { font-weight: 400; }
    .num-cell { text-align: right; font-variant-numeric: tabular-nums; }
    .ctr-cell { text-align: center; }
    .jenis-cell { text-align: left; }
    .rko-stack-item + .rko-stack-item { margin-top: 4px; }
    .rko-stack-spaced + .rko-stack-spaced { margin-top: 6px; }
    .rko-pj-item + .rko-pj-item { margin-top: 4px; }
    .sig-wrap { margin-top: 18px; display: flex; justify-content: flex-end; break-inside: avoid; page-break-inside: avoid; }
    .sig-box { width: 320px; text-align: ${sigAlignCss}; font-size: 8.5pt; line-height: 1.35; }
    .sig-anchor { min-height: 96px; display: flex; align-items: center; justify-content: ${
      model.ttdAlign === 'left' ? 'flex-start' : 'center'
    }; font-family: monospace; font-size: 8.5pt; margin: 8px 0; }
    .sig-nama { font-weight: 700; text-decoration: underline; text-transform: uppercase; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="rko-kop-wrap">
    <img class="rko-kop-img" src="${htmlEscape(resolvedKopUrl)}" alt="Kop Surat" />
  </div>
  <div class="rko-title-wrap">
    <div class="rko-title-1">${htmlEscape(model.titleLine1)}</div>
    <div class="rko-title-2">${htmlEscape(model.titleLine2)}</div>
  </div>

  <table class="rko-table">
    <colgroup>
      <col style="width:15.5%;" />
      <col style="width:19.5%;" />
      <col style="width:9%;" />
      <col style="width:6%;" />
      <col style="width:6.5%;" />
      <col style="width:9.5%;" />
      <col style="width:6.25%;" />
      <col style="width:6.25%;" />
      <col style="width:6.25%;" />
      <col style="width:6.25%;" />
      <col style="width:9%;" />
    </colgroup>
    <thead>
      <tr class="hdr-row">
        <th style="width:15.5%;">PROGRAM/KEGIATAN/SUB KEGIATAN</th>
        <th style="width:19.5%;">INDIKATOR KINERJA</th>
        <th style="width:9%;">ANGGARAN</th>
        <th style="width:6%;">SUMBER ANGGARAN</th>
        <th style="width:6.5%;">TARGET FISIK TAHUNAN</th>
        <th style="width:9.5%;">JENIS TARGET</th>
        <th style="width:6.25%;">TRIWULAN I</th>
        <th style="width:6.25%;">TRIWULAN II</th>
        <th style="width:6.25%;">TRIWULAN III</th>
        <th style="width:6.25%;">TRIWULAN IV</th>
        <th style="width:9%;">PENANGGUNG JAWAB</th>
      </tr>
      <tr class="num-hdr-row">
        <th>1</th>
        <th>2</th>
        <th>3</th>
        <th>4</th>
        <th>5</th>
        <th>6</th>
        <th>7</th>
        <th>8</th>
        <th>9</th>
        <th>10</th>
        <th>11</th>
      </tr>
    </thead>
    ${blocksHtml}
  </table>

  <div class="sig-wrap">
    <div class="sig-box">
      <div class="bold" style="white-space:pre-line;">${htmlEscape(
        model.signatory.jabatanUpper
      )}</div>
      <div class="sig-anchor">${
        model.includeAnchor ? htmlEscape(model.anchorTte) : '&nbsp;'
      }</div>
      <div class="sig-nama">${htmlEscape(model.signatory.nama)}</div>
      <div>${htmlEscape(model.signatory.pangkatClean)}</div>
      ${
        model.signatory.nip
          ? `<div>NIP: ${htmlEscape(model.signatory.nip)}</div>`
          : ''
      }
    </div>
  </div>
</body>
</html>`;
}

export function printDokumenRkoPdf(model: DokumenRkoModel): void {
  const resolvedKopUrl = resolvePrintableKopUrl(
    model.kopImageUrl,
    window.location.origin
  );
  const html = buildDokumenRkoPrintHtml(model, resolvedKopUrl);
  const win = window.open('', '_blank', 'width=1200,height=820');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    win.print();
  };

  const img = win.document.querySelector('img.rko-kop-img') as HTMLImageElement | null;
  if (img && !img.complete) {
    img.addEventListener('load', () => window.setTimeout(triggerPrint, 200), {
      once: true,
    });
    img.addEventListener('error', () => window.setTimeout(triggerPrint, 200), {
      once: true,
    });
    window.setTimeout(triggerPrint, 900);
  } else {
    window.setTimeout(triggerPrint, 450);
  }
}
