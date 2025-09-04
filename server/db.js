// server/db.js
import Database from 'better-sqlite3';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';

const DATA_DIR = process.env.DATA_DIR || '/data';
if (!existsSync(DATA_DIR)) {
  try { mkdirSync(DATA_DIR, { recursive: true }); } catch (_) {}
}

const DB_PATH = join(DATA_DIR, 'app.db');
export const db = new Database(DB_PATH);

export function ensureSchema() {
  // WAL = safe concurrent reads + durability
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      start_date TEXT NOT NULL,
      weeks INTEGER NOT NULL DEFAULT 7,
      rules TEXT,
      metrics TEXT
    );
    CREATE TABLE IF NOT EXISTS days (
      project_id TEXT NOT NULL,
      date TEXT NOT NULL,
      data TEXT NOT NULL,
      PRIMARY KEY (project_id, date)
    );
    CREATE TABLE IF NOT EXISTS reports (
      project_id TEXT NOT NULL,
      date TEXT NOT NULL,
      data TEXT NOT NULL,
      PRIMARY KEY (project_id, date)
    );
    CREATE TABLE IF NOT EXISTS wellness (
      project_id TEXT NOT NULL,
      date TEXT NOT NULL,
      data TEXT NOT NULL,
      PRIMARY KEY (project_id, date)
    );
    CREATE TABLE IF NOT EXISTS weeks (
      project_id TEXT NOT NULL,
      idx INTEGER NOT NULL,
      metrics_done TEXT,
      expected_pct REAL,
      actual_pct REAL,
      PRIMARY KEY (project_id, idx)
    );
  `);
}