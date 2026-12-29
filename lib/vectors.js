// Search by meaning, with vectors made by scripts/embedDocuments.mjs. Without data/vectors.json, or
// when the call fails, it finds nothing and the search on words does the work alone.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { defaultIndex } from './documents.js';
import { embed } from './sarvam.js';

export const SIZE = 256; // of 768: the model lets the first values stand for the whole
const CLOSE = 0.35; // further away is about something else
const file = new URL('../data/vectors.json', import.meta.url);
const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};

export const asDocument = ({ doc, text }) => `title: ${doc.title} | text: ${text}`;
const asQuery = (question) => `task: search result | query: ${question}`;
// The same words keep the same vector, so only new or changed text is sent again.
export const keyOf = (passage) => createHash('sha1').update(asDocument(passage)).digest('hex').slice(0, 16);

// Shortened, scaled back to length 1 and stored in one byte for each value.
export function shorten(vector) {
  const head = vector.slice(0, SIZE);
  const length = Math.hypot(...head) || 1;
  return head.map((v) => v / length);
}
export const pack = (vector) => Buffer.from(Int8Array.from(shorten(vector), (v) => Math.round(v * 127)).buffer).toString('base64');
export const unpack = (text) => new Int8Array(Buffer.from(text, 'base64'));

export function closest(query, passages, vectors, limit) {
  const q = shorten(query);
  return passages
    .flatMap((p) => {
      const packed = vectors[keyOf(p)];
      return packed ? [{ ...p, closeness: unpack(packed).reduce((sum, v, i) => sum + (v / 127) * q[i], 0) }] : [];
    })
    .filter((p) => p.closeness >= CLOSE)
    .sort((a, b) => b.closeness - a.closeness)
    .slice(0, limit);
}

export async function nearestPassages(question, limit, { vectors = saved, index } = {}) {
  if (!Object.keys(vectors).length) return [];
  try {
    const [query] = await embed([asQuery(question)]);
    return closest(query, (index ?? defaultIndex()).passages, vectors, limit);
  } catch (error) {
    console.error(error.message);
    return [];
  }
}
