/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DokumenRktModel, RktTableRow } from './dokumenRktData';
import { resolvePrintableKopUrl } from './dokumenRkoPrint';

function htmlEscape(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderIndicatorHtml(nama: string, target: string): string {
  if (!nama && !target) return '';
  return `<div class="rkt-ind-name">${htmlEscape(
    nama
  )}</div><div class="rkt-ind-target">Target : ${htmlEscape(target)}</div>`;
}

function buildRktRowsHtml(rows: RktTableRow[]): string {
  if (rows.length === 0) {
    return `<tr><td colspan="8" style="text-align:center; padding:16px;">Belum ada data cascading Tujuan, Sasaran, Program, dan Kegiatan untuk tahun ini.</td></tr>`;
  }

  return rows
    .map(
      (r) => `<tr>
      <td>${r.showTujuan ? htmlEscape(r.tujuanUraian) : ''}</td>
      <td>${
        r.showIndTujuan
          ? renderIndicatorHtml(r.indTujuanNama, r.indTujuanTarget)
          : ''
      }</td>
      <td>${r.showSasaran ? htmlEscape(r.sasaranUraian) : ''}</td>
      <td>${
        r.showIndSasaran
          ? renderIndicatorHtml(r.indSasaranNama, r.indSasaranTarget)
          : ''
      }</td>
      <td>${r.showProgram ? htmlEscape(r.programUraian) : ''}</td>
      <td>${
        r.showIndProgram
          ? renderIndicatorHtml(r.indProgramNama, r.indProgramTarget)
          : ''
      }</td>
      <td>${htmlEscape(r.kegiatanUraian)}</td>
      <td>${renderIndicatorHtml(r.indKegiatanNama, r.indKegiatanTarget)}</td>
    </tr>`
    )
    .join('');
}

export function buildDokumenRktPrintHtml(
  model: DokumenRktModel,
  kopUrlOverride?: string
): string {
  const resolvedKopUrl = resolvePrintableKopUrl(
    kopUrlOverride || model.kopImageUrl
  );
  const sigAlignCss = model.ttdAlign === 'left' ? 'left' : 'center';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${htmlEscape(model.titleLine1)} - ${htmlEscape(model.titleLine2)}</title>
  <style>
    @page { size: 297mm 210mm; margin: 9mm 10mm 10mm 10mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; font-size: 7.8pt; line-height: 1.28; color: #000; background: #fff; }
    .rkt-kop-wrap { width: 100%; margin: 0 0 8px 0; text-align: center; }
    .rkt-kop-img { width: 100%; max-height: 82px; height: auto; object-fit: contain; display: block; margin: 0 auto; }
    .rkt-title-wrap { text-align: center; margin: 0 0 10px 0; }
    .rkt-title-line { font-size: 9.5pt; font-weight: 700; line-height: 1.3; }
    table.rkt-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    table.rkt-table thead { display: table-header-group; }
    table.rkt-table th, table.rkt-table td { border: 1px solid #000; padding: 4px 5px; vertical-align: top; word-wrap: break-word; overflow-wrap: break-word; }
    table.rkt-table tr.hdr-top th { background: #F4CCCC; font-weight: 700; text-align: center; font-size: 7.8pt; vertical-align: middle; }
    table.rkt-table tr.hdr-sub th { background: #F4CCCC; font-weight: 400; font-style: italic; text-align: center; font-size: 7.4pt; vertical-align: middle; }
    table.rkt-table tbody tr { break-inside: avoid; page-break-inside: avoid; }
    .rkt-ind-name { margin-bottom: 2px; }
    .rkt-ind-target { font-weight: 700; }
    .sig-wrap { margin-top: 18px; display: flex; justify-content: flex-end; break-inside: avoid; page-break-inside: avoid; }
    .sig-box { width: 320px; text-align: ${sigAlignCss}; font-size: 8.5pt; line-height: 1.35; }
    .sig-anchor { min-height: 92px; display: flex; align-items: center; justify-content: ${
      model.ttdAlign === 'left' ? 'flex-start' : 'center'
    }; font-family: monospace; font-size: 8.5pt; margin: 6px 0; }
    .sig-nama { font-weight: 700; text-decoration: underline; text-transform: uppercase; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="rkt-kop-wrap">
    <img class="rkt-kop-img" src="${htmlEscape(resolvedKopUrl)}" alt="Kop Surat" />
  </div>
  <div class="rkt-title-wrap">
    <div class="rkt-title-line">${htmlEscape(model.titleLine1)}</div>
    <div class="rkt-title-line">${htmlEscape(model.titleLine2)}</div>
    <div class="rkt-title-line">${htmlEscape(model.titleLine3)}</div>
  </div>

  <table class="rkt-table">
    <colgroup>
      <col style="width:10.5%;" />
      <col style="width:12.5%;" />
      <col style="width:10.5%;" />
      <col style="width:12.5%;" />
      <col style="width:12%;" />
      <col style="width:15%;" />
      <col style="width:12%;" />
      <col style="width:15%;" />
    </colgroup>
    <thead>
      <tr class="hdr-top">
        <th colspan="2" style="width:23%;">TUJUAN</th>
        <th colspan="2" style="width:23%;">SASARAN STRATEGIS</th>
        <th colspan="2" style="width:27%;">PROGRAM</th>
        <th colspan="2" style="width:27%;">KEGIATAN</th>
      </tr>
      <tr class="hdr-sub">
        <th style="width:10.5%;">Uraian</th>
        <th style="width:12.5%;">Indikator Tujuan dan Target</th>
        <th style="width:10.5%;">Uraian</th>
        <th style="width:12.5%;">Indikator Sasaran dan Target</th>
        <th style="width:12%;">Uraian</th>
        <th style="width:15%;">Indikator Program dan Target</th>
        <th style="width:12%;">Uraian</th>
        <th style="width:15%;">Indikator Kegiatan dan Target</th>
      </tr>
    </thead>
    <tbody>
      ${buildRktRowsHtml(model.rows)}
    </tbody>
  </table>

  <div class="sig-wrap">
    <div class="sig-box">
      <div>${htmlEscape(model.kota)}, ${htmlEscape(model.tanggalFormatted)}</div>
      <div class="bold" style="white-space:pre-line;">${htmlEscape(
        model.signatory.jabatan
      )}</div>
      <div class="sig-anchor">${
        model.includeAnchor ? htmlEscape(model.anchorTte) : '&nbsp;'
      }</div>
      <div class="sig-nama">${htmlEscape(model.signatory.nama)}</div>
      ${
        model.signatory.nip
          ? `<div>NIP. ${htmlEscape(model.signatory.nip)}</div>`
          : ''
      }
    </div>
  </div>
</body>
</html>`;
}

export function printDokumenRktPdf(model: DokumenRktModel): void {
  const resolvedKopUrl = resolvePrintableKopUrl(
    model.kopImageUrl,
    window.location.origin
  );
  const html = buildDokumenRktPrintHtml(model, resolvedKopUrl);
  const w = window.open('', '_blank', 'width=1280,height=860');
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  window.setTimeout(() => {
    w.print();
  }, 450);
}
