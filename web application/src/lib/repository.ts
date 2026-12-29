import fs from "node:fs/promises";
import path from "node:path";
import { getPool, hasDatabaseUrl } from "./db.ts";
import type {
  Agency,
  DocumentRecord,
  RecordItem,
  UpdatesFile,
  WorkRecord,
  WorkStatus,
} from "./types.ts";

interface RecordsJsonFile {
  lastUpdated?: string | null;
  records: RecordItem[];
}

export interface RepositorySnapshot {
  records: RecordItem[];
  lastUpdated: string | null;
  totalRecords: number;
  backend: "postgres" | "json";
}

function getDataPath(filename: string): string {
  return path.join(process.cwd(), "data", filename);
}

function toIsoOrNull(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  const parsed = new Date(String(val));
  return Number.isNaN(parsed.getTime()) ? String(val) : parsed.toISOString();
}

function toDateOnlyString(val: unknown): string {
  if (!val) return "2026-12-29";
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function computeBalance(
  planned: number | null,
  spent: number | null,
): number | null {
  if (planned === null || spent === null) return null;
  return planned - spent;
}

function sortNewestFirst(records: RecordItem[]): RecordItem[] {
  return [...records].sort((a, b) => {
    const aTime = Date.parse(a.updatedAt || "");
    const bTime = Date.parse(b.updatedAt || "");
    if (!Number.isNaN(aTime) && !Number.isNaN(bTime) && aTime !== bTime) {
      return bTime - aTime;
    }
    return 0;
  });
}

async function fetchQueryEmbedding(query: string): Promise<number[] | null> {
  const apiUrl = process.env.EMBEDDING_API_URL?.trim();
  const apiKey = process.env.EMBEDDING_API_KEY?.trim();
  if (!apiUrl || !apiKey) return null;

  try {
    const model = process.env.EMBEDDING_MODEL?.trim() || "text-embedding-3-small";
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, input: query }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      data?: Array<{ embedding?: number[] }>;
    };
    const embedding = data.data?.[0]?.embedding;
    if (!Array.isArray(embedding) || embedding.length === 0) return null;
    if (!embedding.every((n) => typeof n === "number" && Number.isFinite(n))) {
      return null;
    }
    return embedding;
  } catch {
    return null;
  }
}

async function loadFromJson(): Promise<RepositorySnapshot> {
  const recordsRaw = await fs.readFile(getDataPath("records.json"), "utf8");
  const recordsJson = JSON.parse(recordsRaw) as RecordsJsonFile;

  let updatesRecords: DocumentRecord[] = [];
  let updatesLastUpdated: string | null = null;
  try {
    const updatesRaw = await fs.readFile(getDataPath("updates.json"), "utf8");
    const updatesJson = JSON.parse(updatesRaw) as UpdatesFile;
    if (Array.isArray(updatesJson.records)) {
      updatesRecords = updatesJson.records;
    }
    updatesLastUpdated = updatesJson.lastUpdated ?? null;
  } catch {
    // updates.json is optional when no ingestion run has happened yet
  }

  const normalizedWorks = recordsJson.records.map((rec): RecordItem => {
    if (rec.kind === "work") {
      return {
        ...rec,
        balanceInr: computeBalance(rec.plannedInr, rec.spentInr),
      };
    }
    return rec;
  });

  const allRecords = sortNewestFirst([...updatesRecords, ...normalizedWorks]);

  const candidates = [
    recordsJson.lastUpdated ?? null,
    updatesLastUpdated,
    ...allRecords.map((r) => r.updatedAt),
  ]
    .filter((v): v is string => Boolean(v))
    .map((v) => ({ raw: v, ms: Date.parse(v) }))
    .filter((x) => !Number.isNaN(x.ms))
    .sort((a, b) => b.ms - a.ms);

  return {
    records: allRecords,
    lastUpdated: candidates[0]?.raw ?? null,
    totalRecords: allRecords.length,
    backend: "json",
  };
}

function buildFtsTerms(queryText: string): string[] {
  const stopWords = new Set([
    "the",
    "and",
    "for",
    "with",
    "from",
    "about",
    "into",
    "tell",
    "give",
    "show",
    "what",
    "when",
    "where",
    "which",
    "much",
    "many",
    "does",
    "have",
    "this",
    "that",
    "these",
    "those",
    "they",
    "them",
    "their",
    "more",
    "also",
    "then",
    "than",
    "here",
    "there",
    "explain",
    "simple",
    "simpler",
    "details",
    "provide",
    "info",
    "information",
    "please",
    "report",
    "annual",
    "entha",
    "cheppu",
    "cheppandi",
    "gurunchi",
    "gurinchi",
    "kotha",
    "enti",
    "em",
    "inka",
    "ipudu",
    "me",
    "my",
    "our",
    "you",
    "your",
    "of",
    "in",
    "on",
    "to",
    "is",
    "are",
    "was",
    "were",
    "did",
    "can",
    "could",
    "will",
    "would",
    "how",
    "why",
    "it",
    "its",
    "a",
    "an",
  ]);
  const tokens = queryText
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9]/g, ""))
    .filter((t) => t.length >= 2 && !stopWords.has(t));
  return [...new Set(tokens)].slice(0, 16);
}

async function loadFromPostgres(
  queryText?: string,
  contextText?: string,
): Promise<RepositorySnapshot> {
  const pool = getPool();

  const [worksRes, docsRes, countRes, lastRunRes] = await Promise.all([
    pool.query(`
      SELECT
        w.id,
        w.title_te,
        w.title_en,
        w.place,
        w.year,
        w.agency,
        w.status,
        w.planned_inr,
        w.spent_inr,
        w.balance_inr,
        w.updated_at,
        s.department,
        s.title AS source_title,
        s.issuer AS source_issuer,
        s.url AS source_url,
        s.is_demo AS source_is_demo,
        s.checked_on::text AS source_checked_on
      FROM works w
      JOIN sources s ON s.id = w.source_id
      ORDER BY w.updated_at DESC
      LIMIT 50
    `),
    pool.query(`
      SELECT
        d.id,
        d.doc_type,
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
      WHERE d.id NOT LIKE '%-full'
      ORDER BY COALESCE(d.published_on, d.created_at::date) DESC, d.created_at DESC
      LIMIT 30
    `),
    pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM works) +
        (SELECT COUNT(*)::int FROM documents WHERE id NOT LIKE '%-full') +
        (SELECT COUNT(*)::int FROM chunks WHERE doc_id LIKE '%-full') AS total_records,
        GREATEST(
          (SELECT MAX(updated_at) FROM works),
          (SELECT MAX(created_at) FROM documents)
        ) AS latest_record_at
    `),
    pool.query(`
      SELECT MAX(finished_at) AS latest_ingest_at
      FROM ingest_runs
      WHERE status = 'success'
    `),
  ]);

  const workRecords: WorkRecord[] = worksRes.rows.map((row) => {
    const planned =
      row.planned_inr === null || row.planned_inr === undefined
        ? null
        : Number(row.planned_inr);
    const spent =
      row.spent_inr === null || row.spent_inr === undefined
        ? null
        : Number(row.spent_inr);
    const balance =
      row.balance_inr === null || row.balance_inr === undefined
        ? computeBalance(planned, spent)
        : Number(row.balance_inr);

    return {
      id: String(row.id),
      kind: "work",
      department: String(row.department),
      titleTe: String(row.title_te),
      titleEn: String(row.title_en),
      place: String(row.place),
      year: String(row.year),
      agency: row.agency as Agency,
      status: row.status as WorkStatus,
      plannedInr: planned,
      spentInr: spent,
      balanceInr: balance,
      bodyText: `${row.title_en} (${row.place}, ${row.year}). Status: ${row.status}. Agency: ${row.agency}. Planned: ${planned ?? "unknown"} rupees. Spent: ${spent ?? "unknown"} rupees.`,
      updatedAt: toIsoOrNull(row.updated_at) ?? "2026-12-29T12:00:00Z",
      source: {
        title: String(row.source_title),
        issuer: String(row.source_issuer),
        url: String(row.source_url),
        checkedOn: toDateOnlyString(row.source_checked_on),
        isDemo: Boolean(row.source_is_demo),
      },
    };
  });

  const docRecords: DocumentRecord[] = docsRes.rows.map((row) => ({
    id: String(row.id),
    kind: "document",
    docType: row.doc_type === "release" ? "release" : "document",
    department: String(row.department),
    titleTe: row.title_te ? String(row.title_te) : null,
    titleEn: row.title_en ? String(row.title_en) : null,
    bodyText: String(row.body_text),
    publishedOn: row.published_on ? toDateOnlyString(row.published_on) : null,
    updatedAt:
      toIsoOrNull(row.published_on) ??
      toIsoOrNull(row.created_at) ??
      "2026-12-29T12:00:00Z",
    source: {
      title: String(row.source_title),
      issuer: String(row.source_issuer),
      url: String(row.source_url),
      checkedOn: toDateOnlyString(row.source_checked_on),
      isDemo: Boolean(row.source_is_demo),
    },
  }));

  // Hybrid retrieval: SQL filters + PostgreSQL FTS across ALL chunks (including full PDFs) + optional pgvector
  const ftsScores = new Map<string, number>();
  const vecScores = new Map<string, number>();
  const matchedFullChunks: DocumentRecord[] = [];

  if (queryText && queryText.trim().length > 0) {
    const primaryTerms = buildFtsTerms(queryText);
    const contextTerms = contextText ? buildFtsTerms(contextText) : [];
    // Prioritize current question terms first, then carry forward recent conversation terms
    const terms = [...new Set([...primaryTerms, ...contextTerms])].slice(0, 16);

    if (terms.length > 0) {
      const orQuery = terms.join(" | ");
      const phraseTerms = primaryTerms.length >= 2 ? primaryTerms : terms;
      const phraseQuery = phraseTerms.slice(0, 4).join(" <-> ");

      try {
        // 1. Score curated documents via chunks FTS
        const ftsDocRes = await pool.query(
          `
          SELECT doc_id, MAX(ts_rank_cd(tsv, to_tsquery('simple', $1))) AS score
          FROM chunks
          WHERE doc_id NOT LIKE '%-full'
            AND tsv @@ to_tsquery('simple', $1)
          GROUP BY doc_id
          ORDER BY score DESC
          LIMIT 20
          `,
          [orQuery],
        );
        for (const r of ftsDocRes.rows) {
          ftsScores.set(String(r.doc_id), Number(r.score));
        }

        // 2. Pull top matching chunks from full-PDF indexed documents
        // Boost exact phrase matches and current-turn terms over older context terms
        const chunkSearchRes = await pool.query(
          `
          SELECT
            c.id AS chunk_id,
            c.chunk_index,
            c.text AS chunk_text,
            d.doc_type,
            d.title_te,
            d.title_en,
            d.published_on::text AS published_on,
            d.created_at,
            s.department,
            s.title AS source_title,
            s.issuer AS source_issuer,
            s.url AS source_url,
            s.is_demo AS source_is_demo,
            s.checked_on::text AS source_checked_on,
            (
              CASE WHEN tsv @@ to_tsquery('simple', $2) THEN 10.0 ELSE 0.0 END
              + ts_rank_cd(tsv, to_tsquery('simple', $1))
              + (
                SELECT COUNT(*)::float
                FROM unnest($3::text[]) AS kw
                WHERE lower(c.text) LIKE '%' || kw || '%'
              ) * 1.25
              + (
                SELECT COUNT(*)::float
                FROM unnest($4::text[]) AS ckw
                WHERE lower(c.text) LIKE '%' || ckw || '%'
              ) * 0.6
            ) AS score
          FROM chunks c
          JOIN documents d ON d.id = c.doc_id
          JOIN sources s ON s.id = d.source_id
          WHERE c.doc_id LIKE '%-full'
            AND c.tsv @@ to_tsquery('simple', $1)
          ORDER BY score DESC
          LIMIT 6
          `,
          [orQuery, phraseQuery, primaryTerms, contextTerms],
        );

        for (const row of chunkSearchRes.rows) {
          matchedFullChunks.push({
            id: String(row.chunk_id),
            kind: "document",
            docType: row.doc_type === "release" ? "release" : "document",
            department: String(row.department),
            titleTe: row.title_te
              ? `${String(row.title_te)} — భాగం ${Number(row.chunk_index) + 1}`
              : null,
            titleEn: row.title_en
              ? `${String(row.title_en)} — excerpt ${Number(row.chunk_index) + 1}`
              : null,
            bodyText: String(row.chunk_text),
            publishedOn: row.published_on
              ? toDateOnlyString(row.published_on)
              : null,
            updatedAt:
              toIsoOrNull(row.published_on) ??
              toIsoOrNull(row.created_at) ??
              "2026-12-29T12:00:00Z",
            source: {
              title: String(row.source_title),
              issuer: String(row.source_issuer),
              url: String(row.source_url),
              checkedOn: toDateOnlyString(row.source_checked_on),
              isDemo: Boolean(row.source_is_demo),
            },
          });
        }
      } catch (err) {
        console.warn("[jana-vaani] chunk FTS search error:", err);
      }
    }

    const queryEmbedding = await fetchQueryEmbedding(queryText);
    if (queryEmbedding) {
      try {
        const vecLiteral = `[${queryEmbedding.join(",")}]`;
        const vecRes = await pool.query(
          `
          SELECT doc_id, MAX(1 - (embedding <=> $1::vector)) AS score
          FROM chunks
          WHERE embedding IS NOT NULL
          GROUP BY doc_id
          ORDER BY score DESC
          LIMIT 20
          `,
          [vecLiteral],
        );
        for (const r of vecRes.rows) {
          vecScores.set(String(r.doc_id), Number(r.score));
        }
      } catch {
        // Non-fatal: fall back to SQL + FTS
      }
    }
  }

  const combined = sortNewestFirst([...workRecords, ...docRecords]);
  const rankedCore = queryText
    ? [...combined].sort((a, b) => {
        const yearMatchA =
          a.kind === "work" && queryText.includes(a.year) ? 0.5 : 0;
        const yearMatchB =
          b.kind === "work" && queryText.includes(b.year) ? 0.5 : 0;
        const scoreA =
          yearMatchA +
          (ftsScores.get(a.id) ?? 0) +
          (vecScores.get(a.id) ?? 0);
        const scoreB =
          yearMatchB +
          (ftsScores.get(b.id) ?? 0) +
          (vecScores.get(b.id) ?? 0);
        if (scoreA !== scoreB) return scoreB - scoreA;
        return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      })
    : combined;

  // Put top FTS-matched PDF chunks right up front alongside curated works & docs
  const finalRecords = [...matchedFullChunks, ...rankedCore].slice(0, 24);
  const totalRecords = Number(
    countRes.rows[0]?.total_records ?? finalRecords.length,
  );
  const latestRecordAt = toIsoOrNull(countRes.rows[0]?.latest_record_at);
  const latestIngestAt = toIsoOrNull(lastRunRes.rows[0]?.latest_ingest_at);

  const lastUpdatedCandidates = [latestIngestAt, latestRecordAt]
    .filter((v): v is string => Boolean(v))
    .sort((a, b) => Date.parse(b) - Date.parse(a));

  return {
    records: finalRecords,
    lastUpdated: lastUpdatedCandidates[0] ?? null,
    totalRecords,
    backend: "postgres",
  };
}

export async function loadRepositorySnapshot(
  queryText?: string,
  contextText?: string,
): Promise<RepositorySnapshot> {
  if (hasDatabaseUrl()) {
    return loadFromPostgres(queryText, contextText);
  }
  return loadFromJson();
}

export async function getHealthSnapshot(): Promise<{
  lastUpdated: string | null;
  records: number;
}> {
  if (hasDatabaseUrl()) {
    const pool = getPool();
    const [countRes, lastRunRes] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COUNT(*)::int FROM works) +
          (SELECT COUNT(*)::int FROM documents WHERE id NOT LIKE '%-full') +
          (SELECT COUNT(*)::int FROM chunks WHERE doc_id LIKE '%-full') AS total_records,
          GREATEST(
            (SELECT MAX(updated_at) FROM works),
            (SELECT MAX(created_at) FROM documents)
          ) AS latest_record_at
      `),
      pool.query(`
        SELECT MAX(finished_at) AS latest_ingest_at
        FROM ingest_runs
        WHERE status = 'success'
      `),
    ]);

    const latestRecordAt = toIsoOrNull(countRes.rows[0]?.latest_record_at);
    const latestIngestAt = toIsoOrNull(lastRunRes.rows[0]?.latest_ingest_at);
    const lastUpdatedCandidates = [latestIngestAt, latestRecordAt]
      .filter((v): v is string => Boolean(v))
      .sort((a, b) => Date.parse(b) - Date.parse(a));

    return {
      lastUpdated: lastUpdatedCandidates[0] ?? null,
      records: Number(countRes.rows[0]?.total_records ?? 0),
    };
  }

  const snap = await loadFromJson();
  return {
    lastUpdated: snap.lastUpdated,
    records: snap.totalRecords,
  };
}

export async function fetchRecordsByIds(ids: string[]): Promise<RecordItem[]> {
  if (ids.length === 0) return [];
  const snap = await loadRepositorySnapshot();
  const byId = new Map(snap.records.map((r) => [r.id, r]));
  const found: RecordItem[] = [];
  for (const id of ids) {
    const rec = byId.get(id);
    if (rec) found.push(rec);
  }
  return found;
}
