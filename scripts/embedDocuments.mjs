// Makes the vectors for search by meaning (data/vectors.json). It spends a little Sarvam credit:
// about 1 rupee for 2,000 passages, and nothing for text that has not changed.
//   npm run embed -- --count     how much is new, with no call
//   npm run embed
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { defaultIndex } from '../lib/documents.js';
import { embed } from '../lib/sarvam.js';
import { asDocument, keyOf, pack } from '../lib/vectors.js';

const BATCH = 64;
const file = new URL('../data/vectors.json', import.meta.url);
const before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const passages = [...new Map(defaultIndex().passages.map((p) => [keyOf(p), p]))];
const after = Object.fromEntries(passages.filter(([key]) => before[key]).map(([key]) => [key, before[key]]));
const fresh = passages.filter(([key]) => !before[key]);
const letters = fresh.reduce((n, [, p]) => n + p.text.length, 0);
console.log(`${passages.length} passages, ${fresh.length} new, about ${Math.round(letters / 3).toLocaleString('en-IN')} tokens`);

if (!process.argv.includes('--count')) {
  const save = () => writeFileSync(file, `{\n${Object.entries(after).map(([k, v]) => `"${k}":"${v}"`).join(',\n')}\n}\n`);
  for (let at = 0; at < fresh.length; at += BATCH) {
    const part = fresh.slice(at, at + BATCH);
    const vectors = await embed(part.map(([, p]) => asDocument(p)), 60_000);
    part.forEach(([key], i) => (after[key] = pack(vectors[i])));
    save(); // what is paid for is kept, even if a later part fails
  }
  save();
  console.log('Saved data/vectors.json');
}
