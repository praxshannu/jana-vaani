// A person's own card is never answered with village works.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ask from '../api/ask.js';
import * as C from '../lib/constants.js';
import { fakeSarvam, pick, post } from './helpers.js';

const run = async (body) => (await post(ask, body)).json();

// Seen on the live site: the AI picked the village's ration work for a question about a card.
test('a ration card question is routed to its department, never answered with village works', async () => {
  for (const question of ['how to get a ration card', 'రేషన్ కార్డు ఎలా తీసుకోవాలి?', 'राशन कार्ड कैसे बनवाएँ?']) {
    fakeSarvam(pick({ recordIds: ['work-122299887'], departmentCode: C.DEPARTMENT_CODES.find((code) => /FCS|CIVIL|FOOD/i.test(code)), issueType: 'other' }));
    const r = await run({ question, language: 'en' });
    assert.equal(r.status, 'no_evidence', question);
    assert.match(r.reply, /department for this is/, question);
    assert.equal(r.shareText.includes('RTI'), false, question);
  }
});

test('the no-spending rule gives the AI nothing to read out', () => {
  assert.doesNotMatch(C.NO_SPENDING_RULE, /note|after your reply/);
});
