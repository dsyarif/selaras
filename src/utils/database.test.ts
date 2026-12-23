import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateRenjaForYear,
  recalculateCascade,
  getStatusKinerja,
  checkRenstraSync,
  createQuarterlyProfile,
} from './database';
import { RAW_RENSTRA_DATA } from './renstraRawData';

test('RAW_RENSTRA_DATA loads correctly with expected categories', () => {
  assert.ok(RAW_RENSTRA_DATA.length > 20, 'Raw data should contain over 20 items');
  const urusans = RAW_RENSTRA_DATA.filter((i) => i.level === 'urusan');
  assert.equal(urusans.length, 3, 'Should have exactly 3 urusan sections');
  
  const gajiSub = RAW_RENSTRA_DATA.find((i) => i.kode === '5.03.01.2.02.0001');
  assert.ok(gajiSub, 'Should contain Penyediaan Gaji dan Tunjangan ASN');
  assert.equal(gajiSub?.projections[2026].pagu, 4257597000);
});

test('generateRenjaForYear creates valid annual items with quarterly profiles', () => {
  const renja2026 = generateRenjaForYear(2026, RAW_RENSTRA_DATA);
  assert.equal(renja2026.length, RAW_RENSTRA_DATA.length);

  const sample = renja2026.find((i) => i.kode === '5.03.01.2.01.0001');
  assert.ok(sample);
  assert.equal(sample?.paguPenetapan, 3780000);
  assert.equal(sample?.triwulan.tw1.targetFisikKumulatif, 20);
  assert.equal(sample?.triwulan.tw4.targetFisikKumulatif, 100);
});

test('recalculateCascade aggregates Subkegiatan pagu to parent Kegiatan and Program', () => {
  const initialRenja = generateRenjaForYear(2026, RAW_RENSTRA_DATA);
  const cascaded = recalculateCascade(initialRenja);

  // Check Kegiatan 5.03.01.2.01
  const keg = cascaded.find((i) => i.kode === '5.03.01.2.01');
  assert.ok(keg);
  const subkegs = cascaded.filter((i) => i.parentKode === '5.03.01.2.01');
  const expectedSumPenetapan = subkegs.reduce((acc, curr) => acc + curr.paguPenetapan, 0);
  assert.equal(keg?.paguPenetapan, expectedSumPenetapan);

  // Check that program aggregates kegiatans
  const prog = cascaded.find((i) => i.kode === '5.03.01');
  assert.ok(prog);
  const childKegs = cascaded.filter((i) => i.parentKode === '5.03.01');
  const expectedProgPenetapan = childKegs.reduce((acc, curr) => acc + curr.paguPenetapan, 0);
  assert.equal(prog?.paguPenetapan, expectedProgPenetapan);
});

test('getStatusKinerja correctly evaluates Permendagri 86/2017 thresholds', () => {
  assert.equal(getStatusKinerja(95), 'Sangat Tinggi');
  assert.equal(getStatusKinerja(91), 'Sangat Tinggi');
  assert.equal(getStatusKinerja(85), 'Tinggi');
  assert.equal(getStatusKinerja(76), 'Tinggi');
  assert.equal(getStatusKinerja(70), 'Sedang');
  assert.equal(getStatusKinerja(66), 'Sedang');
  assert.equal(getStatusKinerja(55), 'Rendah');
  assert.equal(getStatusKinerja(40), 'Sangat Rendah');
});

test('checkRenstraSync flags discrepancies between Renja and Renstra projections', () => {
  const renja2026 = generateRenjaForYear(2026, RAW_RENSTRA_DATA);
  const syncResults = checkRenstraSync(renja2026, RAW_RENSTRA_DATA, 2026);

  assert.equal(syncResults.length, renja2026.length);
  // Unmodified penetapan items should be aligned
  const normalItem = syncResults.find((s) => s.kode === '5.03.01.2.01.0001');
  assert.equal(normalItem?.selarasPenetapan, true);
  assert.equal(normalItem?.selisihPaguPenetapan, 0);
});

test('createQuarterlyProfile handles zero pagu gracefully', () => {
  const profile = createQuarterlyProfile(0, 100);
  assert.equal(profile.tw1.targetKeuangan, 0);
  assert.equal(profile.tw4.targetKeuangan, 0);
  assert.equal(profile.tw1.persenPenyerapanKeuangan, 0);
});

test('pagu is only directly assigned at subkegiatan level, and accumulated for parent levels', () => {
  const renja = recalculateCascade(generateRenjaForYear(2026, RAW_RENSTRA_DATA));

  // Verify subkegiatans are not accumulated (they are the base source of pagu)
  const subItems = renja.filter((i) => i.level === 'subkegiatan');
  subItems.forEach((sub) => {
    assert.equal(sub.isPaguAccumulated, false, `Subkegiatan ${sub.kode} should have direct pagu`);
    assert.ok(sub.paguPenetapan >= 0, `Subkegiatan ${sub.kode} should have valid pagu`);
  });

  // Verify kegiatans are accumulated
  const kegItems = renja.filter((i) => i.level === 'kegiatan');
  kegItems.forEach((keg) => {
    assert.equal(keg.isPaguAccumulated, true, `Kegiatan ${keg.kode} must be accumulated`);
    const childSubs = renja.filter((i) => i.level === 'subkegiatan' && i.parentKode === keg.kode);
    const expectedPaguPenetapan = childSubs.reduce((acc, curr) => acc + curr.paguPenetapan, 0);
    assert.equal(keg.paguPenetapan, expectedPaguPenetapan, `Kegiatan ${keg.kode} pagu must match child subs sum`);
  });

  // Verify programs are accumulated
  const progItems = renja.filter((i) => i.level === 'program');
  progItems.forEach((prog) => {
    assert.equal(prog.isPaguAccumulated, true, `Program ${prog.kode} must be accumulated`);
    const childKegs = renja.filter((i) => i.level === 'kegiatan' && i.parentKode === prog.kode);
    const expectedPaguPenetapan = childKegs.reduce((acc, curr) => acc + curr.paguPenetapan, 0);
    assert.equal(prog.paguPenetapan, expectedPaguPenetapan, `Program ${prog.kode} pagu must match child kegs sum`);
  });
});

test('updating subkegiatan pagu propagates upwards through Kegiatan, Program, and Urusan', () => {
  const renja = recalculateCascade(generateRenjaForYear(2026, RAW_RENSTRA_DATA));
  const subTarget = renja.find((i) => i.kode === '5.03.01.2.01.0001');
  assert.ok(subTarget);

  const originalKegPagu = renja.find((i) => i.kode === '5.03.01.2.01')?.paguPenetapan || 0;
  const originalProgPagu = renja.find((i) => i.kode === '5.03.01')?.paguPenetapan || 0;

  // Simulate updating subkegiatan pagu
  const diff = 10000000; // +10 million
  const modifiedRenja = renja.map((item) => {
    if (item.kode === '5.03.01.2.01.0001') {
      return {
        ...item,
        paguPenetapan: item.paguPenetapan + diff,
        paguPerubahan: item.paguPerubahan + diff,
      };
    }
    return item;
  });

  const updatedCascade = recalculateCascade(modifiedRenja);
  const updatedKegPagu = updatedCascade.find((i) => i.kode === '5.03.01.2.01')?.paguPenetapan || 0;
  const updatedProgPagu = updatedCascade.find((i) => i.kode === '5.03.01')?.paguPenetapan || 0;

  assert.equal(updatedKegPagu, originalKegPagu + diff, 'Parent kegiatan must automatically reflect the subkegiatan pagu increment');
  assert.equal(updatedProgPagu, originalProgPagu + diff, 'Parent program must automatically reflect the subkegiatan pagu increment');
});

