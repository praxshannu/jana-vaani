// Turns an official PDF into page texts, or says why it must not be kept.
import { extractText, getDocumentProxy } from 'unpdf';

export type Page = { page: number; text: string };

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_PAGES = 60;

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

// Scans read by a machine, and Indian language PDFs whose letters come out broken, are not usable text.
const COMMON = /^(?:the|of|and|to|in|is|for|or|a|by|be|on|as|with|any|at|from|not|shall|per|under|fee|fees)$/i;
export function readable(text: string): boolean {
  const tokens = text.split(/\s+/).filter(Boolean);
  const plain = tokens.filter((t) => /^[\x20-\x7e\u2010-\u2026\u20b9]+$/.test(t)).length;
  return tokens.length >= 20 && plain / tokens.length > 0.9 && tokens.filter((t) => COMMON.test(t)).length / tokens.length > 0.05;
}

// One person's mobile number or email can sit in a document that is otherwise fine.
export const withoutContacts = (text: string) =>
  text.replace(/(?<!\d)(?:\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}(?!\d)/g, '[removed]').replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[removed]');

const tidy = (text: string) => text.replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();

// Reads a body in pieces, so a file that is too big is dropped before it fills the memory.
export async function readBytes(res: Response): Promise<Uint8Array> {
  const tooBig = () => new Error('File is too big');
  if (Number(res.headers.get('content-length')) > MAX_BYTES) {
    await res.body?.cancel();
    throw tooBig();
  }
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of res.body ?? []) {
    size += part.length;
    if (size > MAX_BYTES) throw tooBig();
    parts.push(part);
  }
  return new Uint8Array(Buffer.concat(parts));
}

export async function readPdf(bytes: Uint8Array): Promise<string[]> {
  const pdf = await getDocumentProxy(bytes);
  if (pdf.numPages > MAX_PAGES) throw new Error(`Too long: ${pdf.numPages} pages`);
  return (await extractText(pdf, { mergePages: false })).text;
}

// The pages worth keeping, or the reason to skip the document.
export function usablePages(title: string, texts: string[]): { pages: Page[] } | { skip: string } {
  if (texts.join('').replace(/\s/g, '').length < 200) return { skip: 'No text in it (scanned)' };
  if (listsPeople(title, texts.join('\n'))) return { skip: 'Lists people' };
  const pages = texts.map((text, i) => ({ page: i + 1, text: withoutContacts(tidy(text)) })).filter((p) => readable(p.text));
  return pages.length ? { pages } : { skip: 'Text is not readable English' };
}
