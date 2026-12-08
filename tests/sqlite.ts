// node:sqlite wearing the same interface expo-sqlite does.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import type { Db } from '../lib/db/driver';
import { migrate } from '../lib/db/migrations';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

export function memoryDb(path = ':memory:'): Db & { close(): void } {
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
  migrate(db);
  return db;
}

export const seed = () => JSON.parse(fs.readFileSync(new URL('../seed/library.json', import.meta.url), 'utf8'));
