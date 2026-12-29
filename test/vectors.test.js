// Search by meaning, with a fake Sarvam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex, findPassages } from '../lib/documents.js';
import { embed } from '../lib/sarvam.js';
import { asDocument, closest, keyOf, nearestPassages, pack, SIZE, unpack } from '../lib/vectors.js';
import { fakeSarvam } from './helpers.js';

const vector = (...head) => [...head, ...Array(768 - head.length).fill(0)];
const doc = (id, text) => ({ id, title: id, jurisdiction: 'Andhra Pradesh', pages: [{ page: 1, text }] });
const index = buildIndex([doc('crutches', 'Walking supports are given once in three years'), doc('canal', 'Sluice timings of the delta')]);
const [near, far] = index.passages;
const vectors = { [keyOf(near)]: pack(vector(1, 0.1)), [keyOf(far)]: pack(vector(0, 1)) };
const reply = (...list) => ({ data: list.map((embedding, index) => ({ index, embedding })) });

test('a question with none of the same words finds the passage with the same meaning', async () => {
  const question = 'help for someone who lost a leg';
  assert.deepEqual(findPassages(question, { index }), []);
  const calls = fakeSarvam(reply(vector(1, 0)));
  const found = await nearestPassages(question, 3, { vectors, index });
  assert.deepEqual(found.map((p) => p.doc.id), ['crutches']);
  assert.match(calls[0].url, /\/v2\/embeddings$/);
  assert.deepEqual(calls[0].body, { model: 'embeddinggemma-2', input: [`task: search result | query: ${question}`] });
});

test('no vectors means no call, and a failed call means words alone', async () => {
  const calls = fakeSarvam();
  assert.deepEqual(await nearestPassages('x', 3, { vectors: {}, index }), []);
  assert.equal(calls.length, 0);
  fakeSarvam(new Response('', { status: 500 }));
  assert.deepEqual(await nearestPassages('x', 3, { vectors, index }), []);
});

test('vectors are small, close to the original, and tied to the words', () => {
  const full = Array.from({ length: 768 }, (_, i) => Math.sin(i + 1) / 20);
  assert.equal(unpack(pack(full)).length, SIZE);
  const [same] = closest(full, [near], { [keyOf(near)]: pack(full) }, 1);
  assert.ok(same.closeness > 0.99);
  assert.notEqual(keyOf(near), keyOf({ ...near, text: `${near.text} now` }));
  assert.match(asDocument(near), /^title: crutches \| text: Walking/);
});

test('vectors come back in the order they were asked', async () => {
  fakeSarvam({ data: [{ index: 1, embedding: [2] }, { index: 0, embedding: [1] }] });
  assert.deepEqual(await embed(['a', 'b']), [[1], [2]]);
  fakeSarvam({ data: [] });
  await assert.rejects(embed(['a']), /wrong number/);
});
