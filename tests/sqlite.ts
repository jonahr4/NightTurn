// node:sqlite wearing the same interface expo-sqlite does.
import fs from 'node:fs';
import path from 'node:path';
import type { Db } from '../lib/db/driver';
import { migrate } from '../lib/db/migrations';

const { DatabaseSync } = require('node:sqlite');

export function memoryDb(path = ':memory:'): Db & { close(): void } {
  const db = rawDb(path);
  migrate(db);
  return db;
}

/** An empty database with no schema, for testing upgrades. */
export function rawDb(path = ':memory:'): Db & { close(): void } {
  const raw = new DatabaseSync(path);
  const db = {
    execSync: (sql: string) => raw.exec(sql),
    runSync: (sql: string, params: any[]) => raw.prepare(sql).run(...params),
    getAllSync: <T>(sql: string, params: any[]) => raw.prepare(sql).all(...params).map((r: object) => ({ ...r })) as T[],
    withTransactionSync(task: () => void) {
      raw.exec('BEGIN');
      try {
        task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
    close: () => raw.close(),
  };
  return db;
}

export const seed = () => JSON.parse(fs.readFileSync(path.join(__dirname, '../seed/library.json'), 'utf8'));
