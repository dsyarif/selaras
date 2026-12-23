/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DokumenRenaksiModel,
  RenaksiCascadingRow,
  RenaksiTopTableRow,
} from './dokumenRenaksiData';
import { resolvePrintableKopUrl } from './dokumenRkoPrint';

function htmlEscape(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderTopRowsHtml(rows: RenaksiTopTableRow[], emptyLabel: string): string {
  if (rows.length === 0) {
    return `<tr><td colspan="10" style="text-align:center; padding:12px;">${htmlEscape(
      emptyLabel
    )}</td></tr>`;
  }
  return rows
    .map((r) => {
      const mergedCells =
        r.groupSize > 0
          ? `<td rowspan="${r.groupSize}" style="text-align:center;">${htmlEscape(
              r.no
            )}</td>
        <td rowspan="${r.groupSize}" style="text-align:center;">${htmlEscape(
              r.kode
            )}</td>
        <td rowspan="${r.groupSize}">${htmlEscape(r.nama)}</td>`
          : '';
      return `<tr data-row-group="${htmlEscape(r.groupKey)}">
        ${mergedCells}
        <td>${htmlEscape(r.indikator)}</td>
        <td style="text-align:center;">${htmlEscape(r.satuan)}</td>
        <td style="text-align:center;">${htmlEscape(r.targetTahunan)}</td>
        <td style="text-align:center;">${htmlEscape(r.sdTw[0])}</td>
        <td style="text-align:center;">${htmlEscape(r.sdTw[1])}</td>
        <td style="text-align:center;">${htmlEscape(r.sdTw[2])}</td>
        <td style="text-align:center;">${htmlEscape(r.sdTw[3])}</td>
      </tr>`;
    })
    .join('');
}

function getCascadingBg(level: RenaksiCascadingRow['level']): string {
  if (level === 'program') return '#FFF2CC';
  if (level === 'kegiatan') return '#D9EAD3';
  return '#FFFFFF';
}

function renderCascadingRowsHtml(rows: RenaksiCascadingRow[]): string {
  if (rows.length === 0) {
    return `<tr><td colspan="11" style="text-align:center; padding:14px;">Belum ada data Program/Kegiatan/Sub Kegiatan aktif untuk tahapan dan tahun ini.</td></tr>`;
  }
  return rows
    .map(
      (r, idx) => `<tr data-row-group="cas-${idx}" style="background:${getCascadingBg(
        r.level
      )};">
        <td style="text-align:center;">${htmlEscape(r.no)}</td>
        <td>${htmlEscape(r.kode)}</td>
        <td>${htmlEscape(r.nama)}</td>
        <td style="white-space:pre-line;">${htmlEscape(r.indikator)}</td>
        <td style="text-align:center;">${htmlEscape(r.satuan)}</td>
        <td style="text-align:center;">${htmlEscape(r.targetTahunan)}</td>
        <td style="text-align:center;">${htmlEscape(r.sdTw[0])}</td>
        <td style="text-align:center;">${htmlEscape(r.sdTw[1])}</td>
        <td style="text-align:center;">${htmlEscape(r.sdTw[2])}</td>
        <td style="text-align:center;">${htmlEscape(r.sdTw[3])}</td>
        <td style="text-align:center; white-space:pre-line;">${htmlEscape(
          r.penanggungJawab
        )}</td>
      </tr>`
    )
    .join('');
}

function renderRenaksiSignaturesHtml(
  model: DokumenRenaksiModel,
  sigAlignCss: string
): string {
  const topSigs = model.topSignatories || [];
  let topTableHtml = '';
  if (topSigs.length > 0) {
    const pct = (100 / topSigs.length).toFixed(4);
    const colsHtml = topSigs
      .map(() => `<col style="width:${pct}%;" />`)
      .join('');
    const jabCells = topSigs
      .map(
        (s) =>
          `<td style="text-align:${sigAlignCss};">${htmlEscape(s.jabatan)}</td>`
      )
      .join('');
    const anchorCells = topSigs
      .map(
        (s) =>
          `<td class="sig-top-anchor" style="text-align:${sigAlignCss};">${
            model.includeAnchor ? htmlEscape(s.anchorTte) : '&nbsp;'
          }</td>`
      )
      .join('');
    const namaCells = topSigs
      .map(
        (s) =>
          `<td class="sig-top-nama" style="text-align:${sigAlignCss};">${htmlEscape(
            s.nama
          )}</td>`
      )
      .join('');
    topTableHtml = `<table class="sig-top-tbl">
      <colgroup>${colsHtml}</colgroup>
      <tbody>
        <tr class="sig-top-jab">${jabCells}</tr>
        <tr>${anchorCells}</tr>
        <tr>${namaCells}</tr>
      </tbody>
    </table>`;
  }

  return `<div class="sig-section">
    ${topTableHtml}
    <div class="sig-wrap">
      <div class="sig-box">
        <div>${htmlEscape(model.kota)}, ${htmlEscape(
    model.tanggalFormatted
  )}</div>
        <div>Mengetahui,</div>
        <div>${htmlEscape(model.signatory.jabatan)}</div>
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
  </div>`;
}

export function buildDokumenRenaksiPrintHtml(
  model: DokumenRenaksiModel,
  kopUrlOverride?: string
): string {
  const sigAlignCss = model.ttdAlign === 'left' ? 'left' : 'center';
  const resolvedKopUrl = resolvePrintableKopUrl(
    kopUrlOverride || model.kopImageUrl
  );

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${htmlEscape(model.title)} - ${htmlEscape(model.unitKerjaSubtitle)}</title>
  <style>
    @page { size: 297mm 210mm; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 8.4pt; line-height: 1.3; background: #fff; }
    .a4-land { width: 297mm; height: 210mm; padding: 10mm 11mm 10mm 11mm; display: flex; flex-direction: column; justify-content: flex-start; page-break-after: always; break-after: page; overflow: hidden; background: #fff; }
    .a4-land:last-child { page-break-after: auto; break-after: auto; }
    .sheet-body { flex: 1 1 auto; overflow: hidden; }
    .kop-img-wrap { width: 100%; margin: 0 0 8px 0; text-align: center; }
    .kop-img { width: 100%; max-height: 88px; height: auto; object-fit: contain; display: block; margin: 0 auto; }
    .doc-title-wrap { text-align: center; margin: 8px 0 11px 0; }
    .doc-title { font-size: 10.5pt; font-weight: 700; }
    .doc-sub { font-size: 10pt; font-weight: 700; margin-top: 2px; }
    table.rx-tbl { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 8pt; line-height: 1.28; margin-bottom: 12px; }
    table.rx-tbl th, table.rx-tbl td { border: 1px solid #000; padding: 4px 5px; vertical-align: middle; word-wrap: break-word; overflow-wrap: break-word; }
    table.rx-tbl thead th { background: #EA9999; font-weight: 700; text-align: center; }
    .sig-section { margin-top: 16px; break-inside: avoid; page-break-inside: avoid; }
    table.sig-top-tbl { width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 16px; font-size: 7.8pt; line-height: 1.25; }
    table.sig-top-tbl td { border: none; padding: 0 5px; vertical-align: top; word-wrap: break-word; overflow-wrap: break-word; }
    td.sig-top-anchor { height: 84px; vertical-align: middle !important; font-family: monospace; font-size: 7.5pt; }
    td.sig-top-nama { font-weight: 700; }
    .sig-wrap { margin-top: 6px; display: flex; justify-content: center; break-inside: avoid; }
    .sig-box { width: 320px; text-align: ${sigAlignCss}; font-size: 8.6pt; line-height: 1.32; }
    .sig-anchor { min-height: 92px; display: flex; align-items: center; justify-content: ${
      model.ttdAlign === 'left' ? 'flex-start' : 'center'
    }; font-family: monospace; font-size: 8.4pt; margin: 6px 0; }
    .sig-nama { font-weight: 700; text-decoration: underline; text-transform: uppercase; }
    @media screen { body { background: #d6d3d1; padding: 14px 0; } .a4-land { margin: 0 auto 14px auto; box-shadow: 0 4px 18px rgba(0,0,0,0.14); } }
    @media print { body { background: #fff; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; } .a4-land { margin: 0; box-shadow: none; } }
  </style>
</head>
<body>
  <div id="pages-root"></div>

  <div id="flow-source" style="display:none;">
    <div class="flow-chapter">
      <div class="kop-img-wrap">
        <img class="kop-img" src="${htmlEscape(resolvedKopUrl)}" alt="Kop Surat" />
      </div>

      <div class="doc-title-wrap">
        <div class="doc-title">${htmlEscape(model.title)}</div>
        <div class="doc-sub">${htmlEscape(model.unitKerjaSubtitle)}</div>
      </div>

      <table class="rx-tbl">
        <colgroup>
          <col style="width:4%;" />
          <col style="width:7%;" />
          <col style="width:20%;" />
          <col style="width:24%;" />
          <col style="width:8%;" />
          <col style="width:7.4%;" />
          <col style="width:7.4%;" />
          <col style="width:7.4%;" />
          <col style="width:7.4%;" />
          <col style="width:7.4%;" />
        </colgroup>
        <thead>
          <tr>
            <th rowspan="2" style="width:4%;">No.</th>
            <th rowspan="2" style="width:7%;">Kode</th>
            <th rowspan="2" style="width:20%;">Tujuan</th>
            <th rowspan="2" style="width:24%;">Indikator Kinerja</th>
            <th rowspan="2" style="width:8%;">Satuan</th>
            <th colspan="5" style="width:37%;">Target</th>
          </tr>
          <tr>
            <th style="width:7.4%;">Tahunan</th>
            <th style="width:7.4%;">s.d TW I</th>
            <th style="width:7.4%;">s.d TW II</th>
            <th style="width:7.4%;">s.d TW III</th>
            <th style="width:7.4%;">s.d TW IV</th>
          </tr>
        </thead>
        <tbody>${renderTopRowsHtml(
          model.tujuanRows,
          'Belum ada indikator Tujuan aktif.'
        )}</tbody>
      </table>

      <table class="rx-tbl">
        <colgroup>
          <col style="width:4%;" />
          <col style="width:7%;" />
          <col style="width:20%;" />
          <col style="width:24%;" />
          <col style="width:8%;" />
          <col style="width:7.4%;" />
          <col style="width:7.4%;" />
          <col style="width:7.4%;" />
          <col style="width:7.4%;" />
          <col style="width:7.4%;" />
        </colgroup>
        <thead>
          <tr>
            <th rowspan="2" style="width:4%;">No.</th>
            <th rowspan="2" style="width:7%;">Kode</th>
            <th rowspan="2" style="width:20%;">Sasaran Strategis</th>
            <th rowspan="2" style="width:24%;">Indikator Kinerja</th>
            <th rowspan="2" style="width:8%;">Satuan</th>
            <th colspan="5" style="width:37%;">Target</th>
          </tr>
          <tr>
            <th style="width:7.4%;">Tahunan</th>
            <th style="width:7.4%;">s.d TW I</th>
            <th style="width:7.4%;">s.d TW II</th>
            <th style="width:7.4%;">s.d TW III</th>
            <th style="width:7.4%;">s.d TW IV</th>
          </tr>
        </thead>
        <tbody>${renderTopRowsHtml(
          model.sasaranRows,
          'Belum ada indikator Sasaran Strategis aktif.'
        )}</tbody>
      </table>
    </div>

    <div class="flow-chapter">
      <table class="rx-tbl rx-cas-tbl">
        <colgroup>
          <col style="width:3.5%;" />
          <col style="width:9.5%;" />
          <col style="width:18%;" />
          <col style="width:25%;" />
          <col style="width:7%;" />
          <col style="width:5.5%;" />
          <col style="width:5%;" />
          <col style="width:5%;" />
          <col style="width:5%;" />
          <col style="width:5%;" />
          <col style="width:11.5%;" />
        </colgroup>
        <thead>
          <tr>
            <th rowspan="2" style="width:3.5%;">No.</th>
            <th rowspan="2" style="width:9.5%;">Kode</th>
            <th rowspan="2" style="width:18%;">Program/ Kegiatan/ Sub Kegiatan</th>
            <th rowspan="2" style="width:25%;">Indikator Kinerja</th>
            <th rowspan="2" style="width:7%;">Satuan</th>
            <th colspan="5" style="width:25.5%;">Target</th>
            <th rowspan="2" style="width:11.5%;">Penanggung Jawab</th>
          </tr>
          <tr>
            <th style="width:5.5%;">Tahunan</th>
            <th style="width:5%;">s.d TW I</th>
            <th style="width:5%;">s.d TW II</th>
            <th style="width:5%;">s.d TW III</th>
            <th style="width:5%;">s.d TW IV</th>
          </tr>
        </thead>
        <tbody>${renderCascadingRowsHtml(model.cascadingRows)}</tbody>
      </table>

      ${renderRenaksiSignaturesHtml(model, sigAlignCss)}
    </div>
  </div>

  <script>
    (function setupRenaksiPagination() {
      var didRun = false;
      function paginateLandscapeSheets() {
        if (didRun) return;
        didRun = true;

        var root = document.getElementById('pages-root');
        var source = document.getElementById('flow-source');
        if (!root || !source) return;

        function makeSheet() {
          var sec = document.createElement('section');
          sec.className = 'a4-land';
          var body = document.createElement('div');
          body.className = 'sheet-body';
          sec.appendChild(body);
          root.appendChild(sec);
          return { sec: sec, body: body };
        }

        function fits(body) {
          return body.scrollHeight <= body.clientHeight + 1;
        }

        function groupRows(rows) {
          var groups = [];
          var lastKey = null;
          var curGroup = [];
          for (var i = 0; i < rows.length; i++) {
            var tr = rows[i];
            var key = tr.getAttribute('data-row-group') || ('__row_' + i);
            if (curGroup.length === 0 || key === lastKey) {
              curGroup.push(tr);
              lastKey = key;
            } else {
              groups.push(curGroup);
              curGroup = [tr];
              lastKey = key;
            }
          }
          if (curGroup.length > 0) groups.push(curGroup);
          return groups;
        }

        function placeTable(tbl, state) {
          state.body.appendChild(tbl);
          if (fits(state.body)) return state;
          state.body.removeChild(tbl);

          var colgroup = tbl.querySelector('colgroup');
          var thead = tbl.querySelector('thead');
          var tbody = tbl.querySelector('tbody');
          if (!tbody) {
            if (state.body.children.length > 0) state = makeSheet();
            state.body.appendChild(tbl);
            return state;
          }

          var groups = groupRows(Array.prototype.slice.call(tbody.children));
          var gIdx = 0;
          while (gIdx < groups.length) {
            var partTbl = tbl.cloneNode(false);
            if (colgroup) partTbl.appendChild(colgroup.cloneNode(true));
            if (thead) partTbl.appendChild(thead.cloneNode(true));
            var partBody = document.createElement('tbody');
            partTbl.appendChild(partBody);
            state.body.appendChild(partTbl);

            var addedGroups = 0;
            while (gIdx < groups.length) {
              var grp = groups[gIdx];
              for (var r = 0; r < grp.length; r++) {
                partBody.appendChild(grp[r]);
              }
              if (
                !fits(state.body) &&
                (addedGroups > 0 || state.body.children.length > 1)
              ) {
                for (var r2 = 0; r2 < grp.length; r2++) {
                  if (grp[r2].parentNode === partBody) {
                    partBody.removeChild(grp[r2]);
                  }
                }
                break;
              }
              addedGroups++;
              gIdx++;
            }

            if (addedGroups === 0) {
              state.body.removeChild(partTbl);
              state = makeSheet();
            } else if (gIdx < groups.length) {
              state = makeSheet();
            }
          }
          return state;
        }

        var chapters = Array.prototype.slice.call(
          source.querySelectorAll('.flow-chapter')
        );
        chapters.forEach(function (ch) {
          var state = makeSheet();
          var blocks = Array.prototype.slice.call(ch.children);
          blocks.forEach(function (blk) {
            if (blk.tagName === 'TABLE' && blk.classList.contains('rx-tbl')) {
              state = placeTable(blk, state);
              return;
            }
            state.body.appendChild(blk);
            if (fits(state.body) || state.body.children.length === 1) return;
            state.body.removeChild(blk);
            state = makeSheet();
            state.body.appendChild(blk);
          });
        });

        source.parentNode.removeChild(source);
        window.__renaksiPaginated = true;
      }

      var kopImg = document.querySelector('#flow-source img.kop-img');
      if (kopImg && !kopImg.complete) {
        kopImg.addEventListener('load', paginateLandscapeSheets, { once: true });
        kopImg.addEventListener('error', paginateLandscapeSheets, { once: true });
        window.setTimeout(paginateLandscapeSheets, 550);
      } else {
        paginateLandscapeSheets();
      }
    })();
  </script>
</body>
</html>`;
}

export function printDokumenRenaksiPdf(model: DokumenRenaksiModel): void {
  const resolvedKopUrl = resolvePrintableKopUrl(
    model.kopImageUrl,
    window.location.origin
  );
  const html = buildDokumenRenaksiPrintHtml(model, resolvedKopUrl);
  const win = window.open('', '_blank', 'width=1200,height=820');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();

  let printed = false;
  const triggerWhenReady = (attempt: number) => {
    if (printed) return;
    const isReady = Boolean(
      (win as unknown as { __renaksiPaginated?: boolean }).__renaksiPaginated
    );
    if (isReady || attempt >= 10) {
      printed = true;
      win.print();
      return;
    }
    window.setTimeout(() => triggerWhenReady(attempt + 1), 120);
  };

  window.setTimeout(() => triggerWhenReady(0), 250);
}
