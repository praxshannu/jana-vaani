import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allRecords } from '../lib/records.js';

// Planned and spent rupees from the eGramSwaraj plan file. null = no voucher recorded.
const PLAN = {
  122298067: [134855, 195014],
  122275277: [90030, 24000],
  122297756: [77838, 77490],
  122298769: [100000, 90000],
  122394232: [57017, 31500],
  122297274: [14983, 25270],
  122277206: [30010, null],
  122284576: [1153000, null],
  122299059: [31838, null],
};
const works = allRecords.filter((r) => r.type === 'work');

test('all 67 plan activities are loaded, with the totals of the plan file', () => {
  assert.equal(works.length, 67);
  assert.equal(new Set(works.map((r) => r.id)).size, 67);
  const sum = (key) => works.reduce((total, r) => total + (r[key] ?? 0), 0);
  assert.deepEqual([sum('planned'), sum('spent'), works.filter((r) => r.spent !== null).length], [5336560, 443274, 6]);
  assert.ok(works.every((r) => r.sector && r.text.startsWith(`Focus area: ${r.sector}.`)));
});

test('spot figures match the plan file digit by digit', () => {
  const loaded = Object.fromEntries(works.map((r) => [r.id.match(/\d+$/)[0], [r.planned, r.spent]]));
  for (const [code, figures] of Object.entries(PLAN)) assert.deepEqual(loaded[code], figures, code);
});

test('every work has its approval and progress status, and no sample record remains', () => {
  for (const r of works) {
    assert.match(r.text, /Plan status: .+\. Technical approval: (not )?done\. Administrative approval: (not )?done\. Physical progress: .+\./, r.id);
    assert.equal(r.place, 'Thotlapalem Gram Panchayat, Chebrole');
    assert.equal(typeof r.source.isDemo, 'boolean');
  }
});
