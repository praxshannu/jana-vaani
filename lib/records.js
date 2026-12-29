import { readFileSync } from 'node:fs';

const read = (url) => JSON.parse(readFileSync(url, 'utf8'));
const records = read(new URL('../data/records.json', import.meta.url));
const updates = read(new URL('../data/updates.json', import.meta.url));

// Newest releases first, then the other records.
export const allRecords = [
  ...[...updates.releases].sort((a, b) => (b.publishedOn ?? b.source.checkedOn).localeCompare(a.publishedOn ?? a.source.checkedOn)),
  ...records,
];
export const lastUpdated = updates.lastUpdated ?? null;
