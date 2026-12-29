import fs from "node:fs/promises";
import path from "node:path";
import * as cheerio from "cheerio";
import pdfParse from "pdf-parse";
import { closePool, getPool, hasDatabaseUrl } from "../src/lib/db.ts";
import {
  isAllowlistedGovUrl,
  isSummaryNumericallyGrounded,
  parseHtmlDocumentItems,
  parseRssItems,
  sha256Hex,
  splitIntoChunks,
} from "../src/lib/ingestion.ts";
import {
  hasSarvamApiKey,
  runSarvamIngestionSummary,
} from "../src/lib/sarvam.ts";
import type {
  DocumentRecord,
  UpdatesFile,
  WatchlistSite,
} from "../src/lib/types.ts";

const MAX_NEW_PER_SITE = 5;
const MAX_EXPORTED_RELEASES = 60;
const MAX_FETCH_BYTES = 10 * 1024 * 1024;
const MAX_REDIRECTS = 3;

function getDataPath(file: string): string {
  return path.join(process.cwd(), "data", file);
}

/**
 * Fetches an allowlisted HTTPS `.gov.in` / `.nic.in` URL while re-validating
 * every redirect hop against the strict domain allowlist.
 */
async function safeFetchAllowlisted(url: string): Promise<Response> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowlistedGovUrl(current)) {
      throw new Error(`Blocked non-allowlisted URL: ${current}`);
    }
    const res = await fetch(current, {
      redirect: "manual",
      headers: {
        "User-Agent": "JanaVaaniBot/2.0 (student civic prototype)",
      },
      signal: AbortSignal.timeout(20_000),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) {
        throw new Error(`Redirect without Location header from ${current}`);
      }
      current = new URL(location, current).toString();
      continue;
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${current}`);
    }
    return res;
  }
  throw new Error(`Too many redirects fetching ${url}`);
}

async function readUpdatesBackup(): Promise<UpdatesFile> {
  try {
    const raw = await fs.readFile(getDataPath("updates.json"), "utf8");
    const parsed = JSON.parse(raw) as UpdatesFile;
    return {
      lastUpdated: parsed.lastUpdated ?? null,
      hashes: parsed.hashes ?? {},
      records: Array.isArray(parsed.records) ? parsed.records : [],
    };
  } catch {
    return {
      lastUpdated: null,
      hashes: {},
      records: [],
    };
  }
}

async function extractItemFullText(
  itemUrl: string,
  fallbackText: string,
): Promise<string> {
  const isPdf = /\.pdf(\?|$)/i.test(itemUrl);
  if (!isPdf && fallbackText.length >= 200) {
    return fallbackText;
  }

  try {
    const res = await safeFetchAllowlisted(itemUrl);
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    const contentLength = Number(res.headers.get("content-length") || 0);
    if (contentLength > MAX_FETCH_BYTES) {
      return fallbackText;
    }

    if (isPdf || contentType.includes("application/pdf")) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > MAX_FETCH_BYTES) return fallbackText;
      const parsed = await pdfParse(buf);
      const pdfText = (parsed.text || "").replace(/\s+/g, " ").trim();
      return pdfText.length > 0 ? pdfText : fallbackText;
    }

    if (contentType.includes("text/html")) {
      const html = await res.text();
      const $ = cheerio.load(html);
      $("script, style, nav, footer, header").remove();
      const mainText = ($("main, article").text() || $("body").text())
        .replace(/\s+/g, " ")
        .trim();
      return mainText.length >= fallbackText.length ? mainText : fallbackText;
    }
  } catch (err) {
    console.warn(`Could not fetch detail page ${itemUrl}:`, err);
  }

  return fallbackText;
}

async function upsertReleaseToPostgres(params: {
  sourceId: string;
  department: string;
  issuer: string;
  doc: DocumentRecord;
  contentHash: string;
}): Promise<void> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(
      `
      INSERT INTO sources (id, department, title, issuer, url, is_demo, checked_on, last_hash)
      VALUES ($1, $2, $3, $4, $5, FALSE, $6, $7)
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        issuer = EXCLUDED.issuer,
        url = EXCLUDED.url,
        checked_on = EXCLUDED.checked_on,
        last_hash = EXCLUDED.last_hash
      `,
      [
        params.sourceId,
        params.department,
        params.doc.source.title,
        params.issuer,
        params.doc.source.url,
        params.doc.source.checkedOn,
        params.contentHash,
      ],
    );

    await client.query(
      `
      INSERT INTO documents (id, source_id, doc_type, title_te, title_en, body_text, published_on, created_at)
      VALUES ($1, $2, 'release', $3, $4, $5, $6, NOW())
      ON CONFLICT (id) DO UPDATE SET
        title_te = EXCLUDED.title_te,
        title_en = EXCLUDED.title_en,
        body_text = EXCLUDED.body_text,
        published_on = EXCLUDED.published_on
      `,
      [
        params.doc.id,
        params.sourceId,
        params.doc.titleTe,
        params.doc.titleEn,
        params.doc.bodyText,
        params.doc.publishedOn,
      ],
    );

    const chunks = splitIntoChunks(
      `${params.doc.titleEn ?? ""}\n${params.doc.bodyText}`,
      1000,
    );
    await client.query(`DELETE FROM chunks WHERE doc_id = $1`, [params.doc.id]);
    for (let i = 0; i < chunks.length; i++) {
      await client.query(
        `
        INSERT INTO chunks (id, doc_id, chunk_index, text)
        VALUES ($1, $2, $3, $4)
        `,
        [`${params.doc.id}-${i}`, params.doc.id, i, chunks[i]],
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function main() {
  const watchlistRaw = await fs.readFile(getDataPath("watchlist.json"), "utf8");
  const watchlist = JSON.parse(watchlistRaw) as WatchlistSite[];
  const useDb = hasDatabaseUrl();
  const useSarvam = hasSarvamApiKey();
  const today = new Date().toISOString().slice(0, 10);
  const runIso = new Date().toISOString();

  const backup = await readUpdatesBackup();
  const existingHashes: Record<string, string> = { ...backup.hashes };
  const releaseMap = new Map<string, DocumentRecord>(
    backup.records.map((r) => [r.id, r]),
  );

  if (useDb) {
    const hashRes = await getPool().query(
      `SELECT id, last_hash FROM sources WHERE last_hash IS NOT NULL`,
    );
    for (const row of hashRes.rows) {
      existingHashes[String(row.id)] = String(row.last_hash);
    }
  }

  let totalUpserted = 0;

  for (const site of watchlist) {
    const startedAt = new Date();
    let siteUpserted = 0;
    let siteError: string | null = null;

    try {
      if (!isAllowlistedGovUrl(site.url)) {
        throw new Error(`Watchlist URL rejected (not HTTPS .gov.in/.nic.in): ${site.url}`);
      }

      const feedRes = await safeFetchAllowlisted(site.url);
      const feedBody = await feedRes.text();
      const siteFeedHash = sha256Hex(feedBody);

      if (existingHashes[site.id] === siteFeedHash) {
        console.log(`[skip] ${site.id}: feed unchanged.`);
      } else {
        const items =
          site.type === "rss"
            ? parseRssItems(feedBody, site.url, MAX_NEW_PER_SITE)
            : parseHtmlDocumentItems(feedBody, site.url, MAX_NEW_PER_SITE);

        for (const item of items) {
          const itemSourceId = `src-${site.id}-${sha256Hex(item.url).slice(0, 12)}`;
          const docId = `rel-${site.id}-${sha256Hex(item.url).slice(0, 12)}`;
          const rawText = await extractItemFullText(item.url, item.text);
          const contentHash = sha256Hex(`${item.title}\n${rawText}`);

          if (existingHashes[itemSourceId] === contentHash) {
            console.log(`[skip] ${docId}: unchanged.`);
            continue;
          }

          let bodyText = rawText.slice(0, 600);
          if (useSarvam) {
            const summaryResult = await runSarvamIngestionSummary({
              title: item.title,
              sourceText: rawText,
            });
            if (!summaryResult) {
              console.log(`[drop] ${docId}: not citizen-relevant.`);
              existingHashes[itemSourceId] = contentHash;
              continue;
            }
            if (!isSummaryNumericallyGrounded(summaryResult.summary, `${item.title}\n${rawText}`)) {
              console.warn(
                `[drop] ${docId}: LLM summary contained unsupported number(s).`,
              );
              continue;
            }
            bodyText = summaryResult.summary;
          }

          const doc: DocumentRecord = {
            id: docId,
            kind: "document",
            docType: "release",
            department: site.department,
            titleTe: null,
            titleEn: item.title,
            bodyText,
            publishedOn: item.publishedOn ?? today,
            updatedAt: item.publishedOn
              ? new Date(`${item.publishedOn}T12:00:00Z`).toISOString()
              : runIso,
            source: {
              title: item.title,
              issuer: site.issuer,
              url: item.url,
              checkedOn: today,
              isDemo: false,
            },
          };

          if (useDb) {
            await upsertReleaseToPostgres({
              sourceId: itemSourceId,
              department: site.department,
              issuer: site.issuer,
              doc,
              contentHash,
            });
          }

          existingHashes[itemSourceId] = contentHash;
          releaseMap.set(docId, doc);
          siteUpserted++;
          totalUpserted++;
        }

        existingHashes[site.id] = siteFeedHash;
        if (useDb) {
          await getPool().query(
            `
            INSERT INTO sources (id, department, title, issuer, url, is_demo, checked_on, last_hash)
            VALUES ($1, $2, $3, $4, $5, FALSE, $6, $7)
            ON CONFLICT (id) DO UPDATE SET
              checked_on = EXCLUDED.checked_on,
              last_hash = EXCLUDED.last_hash
            `,
            [
              site.id,
              site.department,
              site.title,
              site.issuer,
              site.url,
              today,
              siteFeedHash,
            ],
          );
        }
      }
    } catch (err) {
      siteError = err instanceof Error ? err.message : String(err);
      console.error(`[fail] ${site.id}: ${siteError}`);
    }

    if (useDb) {
      await getPool()
        .query(
          `
          INSERT INTO ingest_runs (source_id, started_at, finished_at, status, records_upserted, error_msg)
          VALUES ($1, $2, NOW(), $3, $4, $5)
          `,
          [
            siteError ? null : site.id,
            startedAt.toISOString(),
            siteError ? "failed" : "success",
            siteUpserted,
            siteError,
          ],
        )
        .catch((logErr) => {
          console.error("Failed to record ingest_runs row:", logErr);
        });
    }
  }

  // Export newest 60 releases to data/updates.json for static backup visibility
  let exportedRecords = [...releaseMap.values()]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, MAX_EXPORTED_RELEASES);

  if (useDb) {
    try {
      const dbReleases = await getPool().query(`
        SELECT
          d.id,
          d.title_te,
          d.title_en,
          d.body_text,
          d.published_on::text AS published_on,
          d.created_at,
          s.department,
          s.title AS source_title,
          s.issuer AS source_issuer,
          s.url AS source_url,
          s.is_demo AS source_is_demo,
          s.checked_on::text AS source_checked_on
        FROM documents d
        JOIN sources s ON s.id = d.source_id
        WHERE d.doc_type = 'release'
        ORDER BY COALESCE(d.published_on, d.created_at::date) DESC, d.created_at DESC
        LIMIT 60
      `);
      exportedRecords = dbReleases.rows.map((row) => ({
        id: String(row.id),
        kind: "document" as const,
        docType: "release" as const,
        department: String(row.department),
        titleTe: row.title_te ? String(row.title_te) : null,
        titleEn: row.title_en ? String(row.title_en) : null,
        bodyText: String(row.body_text),
        publishedOn: row.published_on ? String(row.published_on).slice(0, 10) : null,
        updatedAt: row.published_on
          ? new Date(`${String(row.published_on).slice(0, 10)}T12:00:00Z`).toISOString()
          : new Date(row.created_at).toISOString(),
        source: {
          title: String(row.source_title),
          issuer: String(row.source_issuer),
          url: String(row.source_url),
          checkedOn: String(row.source_checked_on).slice(0, 10),
          isDemo: Boolean(row.source_is_demo),
        },
      }));
    } catch (err) {
      console.warn("Could not re-export releases from DB:", err);
    }
  }

  const nextUpdates: UpdatesFile = {
    lastUpdated: totalUpserted > 0 ? runIso : backup.lastUpdated,
    hashes: existingHashes,
    records: exportedRecords,
  };

  await fs.writeFile(
    getDataPath("updates.json"),
    `${JSON.stringify(nextUpdates, null, 2)}\n`,
    "utf8",
  );

  console.log(
    `Ingestion finished. Upserted: ${totalUpserted}. Exported backup releases: ${exportedRecords.length}.`,
  );

  await closePool();
}

main().catch(async (err) => {
  console.error("Ingestion worker fatal error:", err);
  await closePool();
  process.exit(1);
});
