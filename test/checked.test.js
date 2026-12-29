// The website says where spending came from, for the six works that were checked and no others.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHECKED_WORK_IDS, spendingChecked, fromEgramSwaraj } from '../src/lib/checked.ts';
import { WORKS } from '../src/lib/explore.ts';
import { COPY } from '../src/lib/copy.ts';

const SIX = ['122298067', '122275277', '122297756', '122298769', '122394232', '122297274'];
const work = (id, spent) => ({ id: `work-${id}`, spent });

test('the label uses the agreed wording', () => {
  assert.equal(COPY.en.checked, 'spent so far, from eGramSwaraj, checked 29 Dec 2026');
  for (const language of ['te', 'hi', 'tenglish']) assert.match(COPY[language].checked, /eGramSwaraj/);
});

test('only the six named works count as checked', () => {
  assert.deepEqual([...CHECKED_WORK_IDS].sort(), [...SIX].sort());
  assert.equal(spendingChecked([work('122298769', 90000)]), true);
  assert.equal(spendingChecked([work('122298769', 90000), work('999999999', 5)]), false);
  assert.equal(spendingChecked([work('122298769', null)]), false);
  assert.equal(spendingChecked([work('122298769', 90000), work('999999999', null)]), true);
});

// The chat's amounts card cannot see which works it adds up, so this must stay true.
test('every work with recorded spending is one of the six', () => {
  const spent = WORKS.filter((w) => w.spent !== null).map((w) => w.id.replace('work-', ''));
  assert.deepEqual(spent.sort(), [...SIX].sort());
});

test('the chat card is labelled only for eGramSwaraj amounts', () => {
  assert.equal(fromEgramSwaraj([{ url: 'https://egramswaraj.gov.in/planWiseActivitiesDetails.do' }]), true);
  assert.equal(fromEgramSwaraj([{ url: 'https://example.org/egramswaraj.gov.in' }]), false);
  assert.equal(fromEgramSwaraj(undefined), false);
});

test('no screen still says the checked figures are unchecked', () => {
  assert.match(COPY.en.demo, /^Planned figures/);
});
