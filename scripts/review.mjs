// A person checks a document before it is used, for example one read from a scan.
//   node scripts/review.mjs                      what is waiting
//   node scripts/review.mjs show <id>            its text
//   node scripts/review.mjs approve <id>         use it in answers (this version only)
//   node scripts/review.mjs reject <id>          never use it
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { collectionStatus, loadAll } from '../lib/admin.js';

const DECISIONS = { approve: 'approved', reject: 'rejected' };

export function decide(reviews, documents, action, id, today) {
  const doc = documents.find((d) => d.id === id);
  if (!doc) throw new Error(`No document ${id}`);
  if (!DECISIONS[action]) throw new Error('Use show, approve or reject');
  return { ...reviews, [id]: { version: doc.version ?? 1, decision: DECISIONS[action], on: today } };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [action, id] = process.argv.slice(2);
  const all = loadAll();
  if (!action) {
    const { review } = collectionStatus(all);
    for (const r of review) console.log(`${r.id ?? '(file)'} | ${r.department ?? '-'} | ${r.reason} | ${r.title}\n    ${r.url}`);
    console.log(`${review.length} waiting`);
  } else if (action === 'show') {
    const doc = all.documents.find((d) => d.id === id);
    console.log(doc ? `${doc.title}\n${doc.url}\n\n${doc.pages.map((p) => `--- page ${p.page}\n${p.text}`).join('\n')}` : `No document ${id}`);
  } else {
    const file = new URL('../data/reviews.json', import.meta.url);
    const before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
    writeFileSync(file, JSON.stringify(decide(before, all.documents, action, id, new Date().toISOString().slice(0, 10)), null, 1) + '\n');
    console.log(`${id} ${DECISIONS[action]}`);
  }
}
