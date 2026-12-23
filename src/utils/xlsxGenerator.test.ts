/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { buildXlsxUint8Array } from './xlsxGenerator';

test('buildXlsxUint8Array creates a valid OOXML XLSX zip preserving NIP strings and numeric values', () => {
  const bytes = buildXlsxUint8Array([
    {
      name: 'Pegawai & Kode: [2026]/Test?',
      headers: ['NIP', 'Nama Lengkap', 'Target'],
      rows: [
        ['199807182025041001', 'Risqiyah, S.Pd.I', 99.5],
        ['5.03.01.2.01.0001', 'Penyusunan Dokumen & Evaluasi', 12],
      ],
    },
  ]);

  // Valid PKZIP local file header signature
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const decoded = new TextDecoder('utf-8').decode(bytes);
  assert.ok(decoded.includes('[Content_Types].xml'));
  assert.ok(decoded.includes('xl/workbook.xml'));
  assert.ok(decoded.includes('xl/styles.xml'));
  assert.ok(decoded.includes('xl/worksheets/sheet1.xml'));
  // Sanitized sheet name <= 31 chars and excludes []:*?/\
  assert.ok(!decoded.includes('[2026]'));
  // Long NIP and dot codes stored as inlineStr so Excel will not convert them to scientific notation
  assert.ok(decoded.includes('t="inlineStr"><is><t xml:space="preserve">199807182025041001</t>'));
  assert.ok(decoded.includes('t="inlineStr"><is><t xml:space="preserve">5.03.01.2.01.0001</t>'));
  assert.ok(decoded.includes('Risqiyah, S.Pd.I'));
  assert.ok(decoded.includes('&amp;'));
  // Numbers encoded numerically
  assert.ok(decoded.includes('t="n"><v>99.5</v>'));
  assert.ok(decoded.includes('t="n"><v>12</v>'));
});
