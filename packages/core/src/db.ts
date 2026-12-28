import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MIGRATIONS } from './migrations';

export type DB = DatabaseSync;

export function openDb(dbPath: string): DB {
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  migrate(db);
  return db;
}

function migrate(db: DB): void {
  const row = db.prepare('PRAGMA user_version').get() as { user_version?: number } | undefined;
  let current = Number(row?.user_version ?? 0);
  for (const m of MIGRATIONS) {
    if (m.version > current) {
      db.exec('BEGIN');
      try {
        db.exec(m.sql);
        db.exec(`PRAGMA user_version = ${m.version};`);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      current = m.version;
    }
  }
}

export function defaultDbPath(): string {
  if (process.env.SOCIALATER_DB) return process.env.SOCIALATER_DB;
  const base = process.env.APPDATA || path.join(os.homedir(), '.config');
  return path.join(base, 'Socialater', 'socialater.db');
}
