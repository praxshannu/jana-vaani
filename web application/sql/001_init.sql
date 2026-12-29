CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS sources (
  id           TEXT PRIMARY KEY,
  department   TEXT NOT NULL,            -- e.g. 'panchayat_raj', 'rti', 'pib'
  title        TEXT NOT NULL,
  issuer       TEXT NOT NULL,
  url          TEXT NOT NULL,
  is_demo      BOOLEAN NOT NULL DEFAULT FALSE,
  checked_on   DATE NOT NULL,
  last_hash    TEXT,
  raw_file_url TEXT                      -- Object storage link to PDF/screenshot
);

CREATE TABLE IF NOT EXISTS works (
  id           TEXT PRIMARY KEY,
  source_id    TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  title_te     TEXT NOT NULL,
  title_en     TEXT NOT NULL,
  place        TEXT NOT NULL,
  year         TEXT NOT NULL,            -- e.g. '2025-26'
  agency       TEXT NOT NULL,            -- 'gramPanchayat' | 'panchayatRajEngineering'
  status       TEXT NOT NULL,            -- 'inProgress' | 'completed' | 'planned'
  planned_inr  BIGINT,
  spent_inr    BIGINT,
  balance_inr  BIGINT GENERATED ALWAYS AS (
    CASE WHEN planned_inr IS NOT NULL AND spent_inr IS NOT NULL
         THEN planned_inr - spent_inr ELSE NULL END
  ) STORED,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS documents (
  id           TEXT PRIMARY KEY,
  source_id    TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  doc_type     TEXT NOT NULL,            -- 'document' | 'release'
  title_te     TEXT,
  title_en     TEXT,
  body_text    TEXT NOT NULL,
  published_on DATE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chunks (
  id           TEXT PRIMARY KEY,
  doc_id       TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  chunk_index  INT NOT NULL,
  text         TEXT NOT NULL,
  tsv          TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple', text)) STORED,
  embedding    VECTOR(1536)              -- Adjust dim to match chosen embedding model
);

CREATE INDEX IF NOT EXISTS idx_chunks_tsv ON chunks USING GIN (tsv);
CREATE INDEX IF NOT EXISTS idx_chunks_embedding ON chunks USING ivfflat (embedding vector_cosine_ops);

CREATE TABLE IF NOT EXISTS ingest_runs (
  id               BIGSERIAL PRIMARY KEY,
  source_id        TEXT REFERENCES sources(id) ON DELETE SET NULL,
  started_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at      TIMESTAMPTZ,
  status           TEXT NOT NULL,        -- 'success' | 'failed'
  records_upserted INT NOT NULL DEFAULT 0,
  error_msg        TEXT
);
