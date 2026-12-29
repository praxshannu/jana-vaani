// Turns an official PDF into page texts, or says why it must not be kept.
import { extractText, getDocumentProxy } from 'unpdf';
import { readable } from '../lib/extract.js';
import { districtsIn } from '../lib/router/area.js';

export { readable };

export type Page = { page: number; text: string };

const MAX_MB = 8;
const MAX_PAGES = 60;

// What a source may ask for (data/watchlist.json). A long report is read whole, but only its pages
// with the wanted words are kept.
export type Limits = { maxPages?: number; maxMb?: number; keep?: string; tables?: boolean; byPage?: boolean };

const count = (text: string, pattern: RegExp) => (text.match(pattern) ?? []).length;

// Documents about people, not rules: names, addresses or ID numbers. Such a document is never kept.
export function listsPeople(title: string, text: string): boolean {
  return (
    /seniority|merit list|candidate|beneficiar(?:y|ies) list|applicants|recruit|vacancy|\bFIR\b/i.test(title) ||
    /(?<!\d)\d{4}[ -]\d{4}[ -]\d{4}(?!\d)/.test(text) ||
    /\b[A-Z]{5}\d{4}[A-Z]\b/.test(text) ||
    count(text, /(?<!\d)[6-9]\d{9}(?!\d)/g) >= 3 ||
    count(text, /\b[SDWC]\/o\b/gi) >= 3 ||
    count(text, /\b(?:Sri|Shri|Smt|Kum|Mr|Mrs|Dr|Ms(?!\.? ?No))\b\.? ?[A-Z]/g) >= 6 || // "G.O.Ms.No." is not a person
    count(text, /seniority list|list of (?:candidates|beneficiaries|applicants|employees)|father'?s name|name of the (?:candidate|employee|beneficiary)/gi) >= 2
  );
}

// One person's mobile number or email can sit in a document that is otherwise fine.
export const withoutContacts = (text: string) =>
  text.replace(/(?<!\d)(?:\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}(?!\d)/g, '[removed]').replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[removed]');

const tidy = (text: string) => text.replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();

// Reads a body in pieces, so a file that is too big is dropped before it fills the memory.
export async function readBytes(res: Response, { maxMb = MAX_MB }: Limits = {}): Promise<Uint8Array> {
  const most = maxMb * 1024 * 1024;
  const tooBig = () => new Error('File is too big');
  if (Number(res.headers.get('content-length')) > most) {
    await res.body?.cancel();
    throw tooBig();
  }
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of res.body ?? []) {
    size += part.length;
    if (size > most) throw tooBig();
    parts.push(part);
  }
  return new Uint8Array(Buffer.concat(parts));
}

export async function readPdf(bytes: Uint8Array, { maxPages = MAX_PAGES }: Limits = {}): Promise<string[]> {
  const pdf = await getDocumentProxy(new Uint8Array(bytes)); // a copy: the reader takes the bytes away
  if (pdf.numPages > maxPages) throw new Error(`Too long: ${pdf.numPages} pages`);
  return (await extractText(pdf, { mergePages: false })).text;
}

// Old Telugu fonts come out of a budget PDF as broken letters beside good English and figures. Only
// the good part is kept: broken letters would be read as other words.
const withoutBrokenLetters = (text: string) =>
  text.split('\n').map((line) => line.replace(/[^\x20-\x7e\u2010-\u2026\u20b9]+/g, ' ').replace(/ {2,}/g, ' ').trim()).filter((line) => /[a-z0-9]/i.test(line)).join('\n');
// A table has few ordinary words, so figures count as readable there.
const readableTable = (text: string) => (text.match(/\d[\d,]*\.\d\d|\d{2,}/g) ?? []).length >= 4;

// Totals in rupees have as many digits as a phone number. A page that names most districts is a table of
// figures, not a list of people.
const districtTable = (text: string) => /\bdistrict/i.test(text) && districtsIn(text) >= 10 && (text.match(/\d+/g) ?? []).length >= 20;

// The pages worth keeping, or the reason to skip the document.
export function usablePages(title: string, texts: string[], { keep, tables = false, byPage = false }: Limits = {}): { pages: Page[] } | { skip: string } {
  if (texts.join('').replace(/\s/g, '').length < 200) return { skip: 'No text in it (scanned)' };
  // A long report may name its officers on one page. That page is dropped, not the report.
  const pageByPage = byPage || !!keep;
  if (!pageByPage && listsPeople(title, texts.join('\n'))) return { skip: 'Lists people' };
  const wanted = keep ? new RegExp(keep, 'i') : null;
  const pages = texts
    .map((text, i) => ({ page: i + 1, text: tidy(tables ? withoutBrokenLetters(text) : text) }))
    .map((p) => ({ ...p, figures: pageByPage && districtTable(p.text) }))
    // Looked for before phone numbers are taken out, or a contact list would pass.
    .filter((p) => !(pageByPage && !p.figures && listsPeople('', p.text)))
    .map((p) => (p.figures ? p : { ...p, text: withoutContacts(p.text) }))
    .filter((p) => (!wanted || wanted.test(p.text)) && (p.figures || readable(p.text) || (tables && (!!wanted || readableTable(p.text)))))
    .map(({ page, text }) => ({ page, text }));
  if (pages.length) return { pages };
  return { skip: wanted ? 'None of its pages has the wanted words' : 'Text is not readable (letters broken in the file)' };
}
