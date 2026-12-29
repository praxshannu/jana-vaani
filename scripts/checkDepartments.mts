// Compares our departments with the Finance Department's own list of heads of department, and saves
// that list. It only reports: a person decides whether to add or rename a department.
//   node scripts/checkDepartments.mts
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { decode } from '../lib/extract.js';
import { open, politely } from './collect/fetcher.mts';

export type Hod = { code: string; name: string; hod: string };

// Rows of "number, department code, name, office code".
export function hodsIn(html: string): Hod[] {
  return [...html.matchAll(/<tr[\s>][\s\S]*?<\/tr>/gi)]
    .map(([row]) => [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => decode(m[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()))
    .filter((c) => c.length >= 4 && /^[A-Z]{3}$/.test(c[1]) && /^[A-Z]{3}\d+$/.test(c[3]))
    .map(([, code, name, hod]) => ({ code, name, hod }));
}

export function compare(ours: { code: string; name: string }[], hods: Hod[]) {
  const theirs = new Set(hods.map((h) => h.code));
  const mine = new Set(ours.map((d) => d.code));
  const plain = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/secretariat|department|[^a-z]/g, '');
  return {
    missing: [...theirs].filter((code) => !mine.has(code)),
    unknown: [...mine].filter((code) => !theirs.has(code)),
    renamed: ours.flatMap((d) => {
      const official = hods.find((h) => h.code === d.code && /secretariat/i.test(h.name));
      return official && plain(official.name) !== plain(d.name) ? [{ code: d.code, ours: d.name, official: official.name }] : [];
    }),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { departments, listSource } = JSON.parse(readFileSync(new URL('../data/departments.json', import.meta.url), 'utf8'));
  const hods = hodsIn(await (await open(listSource, politely(fetch))).text());
  if (hods.length < 100) throw new Error(`Only ${hods.length} rows found, so nothing was saved`);
  writeFileSync(new URL('../data/hods.json', import.meta.url), JSON.stringify({ source: listSource, checkedOn: new Date().toISOString().slice(0, 10), hods }, null, 1) + '\n');
  console.log(`${hods.length} offices, ${new Set(hods.map((h) => h.code)).size} departments`);
  console.log(compare(departments, hods));
}
