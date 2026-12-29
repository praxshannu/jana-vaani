import fs from "node:fs/promises";
import pdfParse from "pdf-parse";
import { closePool, getPool, hasDatabaseUrl } from "../src/lib/db.ts";

const DEFAULT_PDF_URL =
  "https://kdhdoeexobdumakcofxv.supabase.co/storage/v1/object/public/jana-vaani-documents/FINAL%20ANNUAL%20REPORT%20ENGLISH%20with%20cover%20(2).pdf";

const SOURCE_ID = "src-mof-annual-report-2025-26";
const FULL_DOC_ID = "doc-mof-ar-2025-26-full";
const CHUNK_SIZE = 1400;
const CHUNK_OVERLAP = 200;
const BATCH_SIZE = 100;

function splitOverlappingChunks(text: string): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const chunks: string[] = [];
  if (!cleaned) return chunks;

  let start = 0;
  const step = CHUNK_SIZE - CHUNK_OVERLAP;
  while (start < cleaned.length) {
    let end = Math.min(start + CHUNK_SIZE, cleaned.length);
    // Snap end to a word boundary when possible
    if (end < cleaned.length) {
      const nextSpace = cleaned.indexOf(" ", end);
      const prevSpace = cleaned.lastIndexOf(" ", end);
      if (prevSpace > start + CHUNK_SIZE * 0.7) {
        end = prevSpace;
      } else if (nextSpace !== -1 && nextSpace - end < 80) {
        end = nextSpace;
      }
    }
    const piece = cleaned.slice(start, end).trim();
    if (piece.length >= 40) {
      chunks.push(piece);
    }
    if (end >= cleaned.length) break;
    start = Math.max(start + step, end - CHUNK_OVERLAP);
  }
  return chunks;
}

async function main() {
  if (!hasDatabaseUrl()) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const pdfUrl = process.argv[2] || DEFAULT_PDF_URL;
  const localPath = process.argv[3];

  let buffer: Buffer;
  if (localPath) {
    buffer = await fs.readFile(localPath);
    console.log(`Loaded local PDF: ${localPath} (${buffer.length} bytes)`);
  } else {
    console.log(`Downloading PDF from ${pdfUrl} ...`);
    const res = await fetch(pdfUrl, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} downloading PDF`);
    }
    buffer = Buffer.from(await res.arrayBuffer());
    console.log(`Downloaded ${buffer.length} bytes.`);
  }

  const parsed = await pdfParse(buffer);
  const chunks = splitOverlappingChunks(parsed.text);
  console.log(
    `Extracted ${parsed.numpages} pages, ${parsed.text.length} chars -> ${chunks.length} searchable chunks.`,
  );

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(
      `
      INSERT INTO sources (id, department, title, issuer, url, is_demo, checked_on, raw_file_url)
      VALUES ($1, 'panchayat_raj', $2, $3, $4, FALSE, '2026-12-29', $4)
      ON CONFLICT (id) DO UPDATE SET
        url = EXCLUDED.url,
        raw_file_url = EXCLUDED.raw_file_url,
        checked_on = EXCLUDED.checked_on,
        is_demo = FALSE
      `,
      [
        SOURCE_ID,
        "Ministry of Finance Annual Report 2025-2026",
        "Ministry of Finance, Government of India",
        pdfUrl,
      ],
    );

    await client.query(
      `
      INSERT INTO documents (id, source_id, doc_type, title_te, title_en, body_text, published_on, created_at)
      VALUES ($1, $2, 'document', $3, $4, $5, '2026-01-01', NOW())
      ON CONFLICT (id) DO UPDATE SET
        title_te = EXCLUDED.title_te,
        title_en = EXCLUDED.title_en,
        body_text = EXCLUDED.body_text
      `,
      [
        FULL_DOC_ID,
        SOURCE_ID,
        "ఆర్థిక మంత్రిత్వ శాఖ వార్షిక నివేదిక 2025-2026 (పూర్తి PDF)",
        "Ministry of Finance Annual Report 2025-2026 (Full PDF)",
        `Full-text searchable index of the Ministry of Finance, Government of India Annual Report 2025-2026 (${parsed.numpages} pages, ${chunks.length} indexed sections).`,
      ],
    );

    await client.query(`DELETE FROM chunks WHERE doc_id = $1`, [FULL_DOC_ID]);

    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
      const batch = chunks.slice(i, i + BATCH_SIZE);
      const values: string[] = [];
      const params: unknown[] = [];
      batch.forEach((chunkText, idx) => {
        const chunkIndex = i + idx;
        const base = idx * 4;
        values.push(
          `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4})`,
        );
        params.push(
          `${FULL_DOC_ID}-${chunkIndex}`,
          FULL_DOC_ID,
          chunkIndex,
          chunkText,
        );
      });

      await client.query(
        `
        INSERT INTO chunks (id, doc_id, chunk_index, text)
        VALUES ${values.join(", ")}
        `,
        params,
      );
      process.stdout.write(
        `\rIndexed ${Math.min(i + batch.length, chunks.length)} / ${chunks.length} chunks`,
      );
    }
    process.stdout.write("\n");

    await client.query(
      `
      INSERT INTO ingest_runs (source_id, started_at, finished_at, status, records_upserted, error_msg)
      VALUES ($1, NOW(), NOW(), 'success', $2, NULL)
      `,
      [SOURCE_ID, chunks.length],
    );

    await client.query("COMMIT");
    console.log(
      `Done! Full PDF indexed into Supabase (${chunks.length} chunks in GIN FTS index).`,
    );
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await closePool();
  }
}

main().catch(async (err) => {
  console.error("Full PDF indexing failed:", err);
  await closePool();
  process.exit(1);
});
