import "server-only";
import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import logger from "@/lib/logger";
import type { AnalysisResult } from "@/types/analysis";

const DB_PATH = join(process.cwd(), "data", "analyses.db");

let db: Database | null = null;

function getDb(): Database {
  if (db) return db;
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const instance = new Database(DB_PATH);
  instance.run("PRAGMA journal_mode = WAL");
  instance.run(`
    CREATE TABLE IF NOT EXISTS analyses (
      id TEXT PRIMARY KEY,
      url TEXT NOT NULL,
      brand TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      finished_at INTEGER,
      overall_visibility REAL,
      payload TEXT NOT NULL
    )
  `);
  instance.run(`CREATE INDEX IF NOT EXISTS idx_started ON analyses(started_at DESC)`);
  db = instance;
  return db;
}

export type AnalysisRow = {
  id: string;
  url: string;
  brand: string;
  started_at: number;
  finished_at: number | null;
  overall_visibility: number | null;
  analysis_error?: string | null;
};

export function saveAnalysisStub(args: {
  id: string;
  url: string;
  brand: string;
  startedAt: number;
  payload: AnalysisResult;
}) {
  const stmt = getDb().query(
    `INSERT OR REPLACE INTO analyses (id, url, brand, started_at, finished_at, overall_visibility, payload)
     VALUES ($id, $url, $brand, $startedAt, NULL, NULL, $payload)`,
  );
  stmt.run({
    $id: args.id,
    $url: args.url,
    $brand: args.brand,
    $startedAt: args.startedAt,
    $payload: JSON.stringify(args.payload),
  });
}

export function updateAnalysisPayload(id: string, payload: AnalysisResult) {
  const stmt = getDb().query(`UPDATE analyses SET payload = $payload WHERE id = $id`);
  stmt.run({ $id: id, $payload: JSON.stringify(payload) });
}

export function finalizeAnalysis(args: {
  id: string;
  finishedAt: number;
  overallVisibility: number | null;
  payload: AnalysisResult;
}) {
  const stmt = getDb().query(
    `UPDATE analyses
     SET finished_at = $finishedAt,
         overall_visibility = $overallVisibility,
         payload = $payload
     WHERE id = $id`,
  );
  stmt.run({
    $id: args.id,
    $finishedAt: args.finishedAt,
    $overallVisibility: args.overallVisibility,
    $payload: JSON.stringify(args.payload),
  });
}

export function getAnalysis(id: string): { row: AnalysisRow; result: AnalysisResult } | null {
  const stmt = getDb().query(
    `SELECT id, url, brand, started_at, finished_at, overall_visibility, payload
     FROM analyses WHERE id = $id`,
  );
  const row = stmt.get({ $id: id }) as (AnalysisRow & { payload: string }) | undefined;
  if (!row) return null;
  try {
    const result = JSON.parse(row.payload) as AnalysisResult;
    const { payload: _payload, ...meta } = row;
    return { row: meta as AnalysisRow, result };
  } catch (err) {
    logger.warn({ id, err }, "[db] Failed to parse JSON for analysis");
    return null;
  }
}

export function recentAnalyses(limit = 10): AnalysisRow[] {
  const stmt = getDb().query(
    `SELECT id, url, brand, started_at, finished_at, overall_visibility,
            json_extract(payload, '$.analysisError') as analysis_error
     FROM analyses
     ORDER BY started_at DESC
     LIMIT $limit`,
  );
  return stmt.all({ $limit: limit }) as AnalysisRow[];
}

export function markStaleJobsAsInterrupted(message = "Server restarted during analysis") {
  const select = getDb().query(
    `SELECT id, started_at, payload FROM analyses WHERE finished_at IS NULL`,
  );
  const update = getDb().query(
    `UPDATE analyses
     SET finished_at = $finishedAt,
         overall_visibility = NULL,
         payload = $payload
     WHERE id = $id`,
  );
  const stale = select.all() as Array<{ id: string; started_at: number; payload: string }>;
  for (const row of stale) {
    let parsed: AnalysisResult;
    try {
      parsed = JSON.parse(row.payload) as AnalysisResult;
    } catch (err) {
      logger.warn({ id: row.id, err }, "[db] Failed to parse stale job payload, using empty stub");
      parsed = {
        meta: {
          url: "",
          brand: "",
          prompts: [],
          startedAt: new Date(row.started_at).toISOString(),
        },
        cells: {},
      };
    }
    parsed.analysisError = parsed.analysisError ?? message;
    update.run({
      $id: row.id,
      $finishedAt: row.started_at + 1,
      $payload: JSON.stringify(parsed),
    });
  }
  return stale.length;
}
