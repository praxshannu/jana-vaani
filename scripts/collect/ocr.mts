// Reads scanned PDFs with Tesseract, when it is installed. It uses the page pictures already in the
// PDF, so nothing has to be drawn. A machine can misread a figure, so this text always waits for a
// person to check it before it is used in an answer (see data/reviews.json).
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { extractImages, getDocumentProxy } from 'unpdf';

const run = promisify(execFile);
const MAX_PAGES = 15;
const MIN_PIXELS = 400_000; // smaller pictures are logos and seals

let found: string[] | undefined;
// The installed languages among English, Telugu and Hindi. Empty when there is no Tesseract.
export function ocrLanguages(): string[] {
  if (!found) {
    try {
      const out = execFileSync('tesseract', ['--list-langs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      found = ['tel', 'hin', 'eng'].filter((l) => out.split(/\s+/).includes(l));
    } catch {
      found = [];
    }
  }
  return found;
}

type Picture = { data: Uint8Array; width: number; height: number };

// A plain PPM file from RGBA pixels, which Tesseract reads without any other library.
export function toPpm({ data, width, height }: Picture): Buffer {
  const out = Buffer.alloc(width * height * 3);
  for (let i = 0, o = 0; i < data.length; i += 4) {
    out[o++] = data[i];
    out[o++] = data[i + 1];
    out[o++] = data[i + 2];
  }
  return Buffer.concat([Buffer.from(`P6\n${width} ${height}\n255\n`), out]);
}

// The text of each page, or an empty list when it cannot be read here.
export async function ocrPdf(bytes: Uint8Array): Promise<string[]> {
  const languages = ocrLanguages();
  if (!languages.length) return [];
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  if (pdf.numPages > MAX_PAGES) return [];
  const folder = mkdtempSync(join(tmpdir(), 'jana-ocr-'));
  try {
    const pages: string[] = [];
    for (let page = 1; page <= pdf.numPages; page++) {
      const pictures: Picture[] = (await extractImages(pdf, page)).filter((p) => p.width * p.height >= MIN_PIXELS);
      let text = '';
      for (const [i, picture] of pictures.entries()) {
        const file = join(folder, `${page}-${i}.ppm`);
        writeFileSync(file, toPpm(picture));
        text += (await run('tesseract', [file, 'stdout', '-l', languages.join('+')], { timeout: 60_000, maxBuffer: 4_000_000 })).stdout;
      }
      pages.push(text);
    }
    return pages;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
