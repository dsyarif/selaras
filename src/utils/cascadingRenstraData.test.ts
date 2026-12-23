import test from 'node:test';
import assert from 'node:assert';
import {
  INITIAL_PROGRAM_DATA,
  recalculateCascadingPagu,
  flattenCascadingRenstra,
  buildInitialRenstraDatabase,
} from './cascadingRenstraData.ts';

test('INITIAL_PROGRAM_DATA structure conforms to cascading hierarchy without Urusan', () => {
  assert.strictEqual(INITIAL_PROGRAM_DATA.length, 3, 'Harus memiliki 3 Program Utama');

  const progPenunjang = INITIAL_PROGRAM_DATA.find((p) => p.kode === '5.03.01');
  assert.ok(progPenunjang, 'Program 5.03.01 harus ditemukan');
  assert.strictEqual(progPenunjang.indikatorList.length, 3, 'Program 5.03.01 harus memiliki 3 Indikator Outcome');

  // Verify Indicator 3: Persentase pengadaan/pemeliharaan barang milik daerah
  const ind3 = progPenunjang.indikatorList.find((i) =>
    i.nama.toLowerCase().includes('pengadaan/pemeliharaan barang milik daerah')
  );
  assert.ok(ind3, 'Indikator pengadaan/pemeliharaan barang milik daerah harus ada');

  // Verify that it contains Kegiatan 5.03.01.2.09: Pemeliharaan Barang Milik Daerah
  const keg209 = ind3.kegiatans.find((k) => k.kode === '5.03.01.2.09');
  assert.ok(keg209, 'Indikator 3 harus membawahi Kegiatan 5.03.01.2.09');
  assert.strictEqual(keg209.subkegiatans.length, 3, 'Kegiatan 5.03.01.2.09 harus memiliki 3 Subkegiatan');
});

test('recalculateCascadingPagu propagates Subkegiatan pagu up to Kegiatan, Indikator, and Program', () => {
  const cascaded = recalculateCascadingPagu(INITIAL_PROGRAM_DATA);

  const progPenunjang = cascaded.find((p) => p.kode === '5.03.01')!;

  // 2025 adalah baseline (tanpa pagu anggaran)
  assert.strictEqual(progPenunjang.pagu[2025], 0, 'Pagu 2025 (Baseline) harus Rp 0');
  // 2026 Program Pagu must match official Rp 4.484.502.000
  assert.strictEqual(progPenunjang.pagu[2026], 4484502000, 'Pagu 2026 Program 5.03.01 harus Rp 4.484.502.000');
  // 2027 Program Pagu must match official Rp 5.156.664.000
  assert.strictEqual(progPenunjang.pagu[2027], 5156664000, 'Pagu 2027 Program 5.03.01 harus Rp 5.156.664.000');

  // Program Kepegawaian (05.03.02): 2026 = Rp 880.056.000, 2027 = Rp 1.167.580.000
  const progKepegawaian = cascaded.find((p) => p.kode === '05.03.02')!;
  assert.strictEqual(progKepegawaian.pagu[2026], 880056000);
  assert.strictEqual(progKepegawaian.pagu[2027], 1167580000);

  // Program Diklat/Pengembangan SDM (05.04.02): 2026 = Rp 984.340.000, 2027 = Rp 1.710.000.000
  const progDiklat = cascaded.find((p) => p.kode === '05.04.02')!;
  assert.strictEqual(progDiklat.pagu[2026], 984340000);
  assert.strictEqual(progDiklat.pagu[2027], 1710000000);

  // Total SKPD Pagu 2026 = 4.484.502.000 + 880.056.000 + 984.340.000 = Rp 6.348.898.000
  const total2026 = cascaded.reduce((sum, p) => sum + p.pagu[2026], 0);
  assert.strictEqual(total2026, 6348898000, 'Total SKPD Pagu 2026 harus Rp 6.348.898.000');

  // Total SKPD Pagu 2027 = 5.156.664.000 + 1.167.580.000 + 1.710.000.000 = Rp 8.034.244.000
  const total2027 = cascaded.reduce((sum, p) => sum + p.pagu[2027], 0);
  assert.strictEqual(total2027, 8034244000, 'Total SKPD Pagu 2027 harus Rp 8.034.244.000');
});

test('flattenCascadingRenstra generates hierarchical rows starting from Program (no Urusan)', () => {
  const cascaded = recalculateCascadingPagu(INITIAL_PROGRAM_DATA);
  const rows = flattenCascadingRenstra(cascaded);

  const progRows = rows.filter((r) => r.level === 'program');
  const indProgRows = rows.filter((r) => r.level === 'indikator_program');
  const kegRows = rows.filter((r) => r.level === 'kegiatan');
  const subRows = rows.filter((r) => r.level === 'subkegiatan');

  assert.strictEqual(progRows.length, 3);
  assert.strictEqual(indProgRows.length, 8); // 3 + 4 + 1
  assert.strictEqual(kegRows.length, 12);
  assert.strictEqual(subRows.length, 31);

  // Verify isPaguAccumulated flag
  subRows.forEach((s) => assert.strictEqual(s.isPaguAccumulated, false));
  kegRows.forEach((k) => assert.strictEqual(k.isPaguAccumulated, true));
  indProgRows.forEach((i) => assert.strictEqual(i.isPaguAccumulated, true));
  progRows.forEach((p) => assert.strictEqual(p.isPaguAccumulated, true));
});

test('buildInitialRenstraDatabase and flattenCascadingRenstra include Tujuan -> Sasaran -> IKU without double counting', () => {
  const db = buildInitialRenstraDatabase();
  assert.ok(Array.isArray(db.tujuans) && db.tujuans.length >= 1);

  const totalProgram2026 = db.programs.reduce((sum, p) => sum + (p.pagu[2026] || 0), 0);
  const totalTujuan2026 = (db.tujuans || []).reduce((sum, t) => sum + (t.pagu[2026] || 0), 0);
  assert.equal(totalTujuan2026, totalProgram2026);
  assert.equal(totalTujuan2026, 6_348_898_000);

  const fullRows = flattenCascadingRenstra(db.programs, db.tujuans);
  assert.equal(fullRows.filter((r) => r.level === 'tujuan').length, 1);
  assert.equal(fullRows.filter((r) => r.level === 'indikator_tujuan').length, 2);
  assert.equal(fullRows.filter((r) => r.level === 'sasaran').length, 3);
  assert.equal(fullRows.filter((r) => r.level === 'indikator_sasaran' && r.isIKU).length, 3);
  assert.equal(fullRows.filter((r) => r.level === 'program').length, 3);
});
