import { openDatabaseAsync } from 'expo-sqlite';
import { seedLibrary } from '../seed';
import { one, run, type Db } from './driver';
import { importLibrary } from './import';
import { migrate } from './migrations';

/** Open, migrate, and on the very first launch bring in the existing library. */
export async function openLibraryDb(): Promise<Db> {
  const sqlite = await openDatabaseAsync('marginalia.db');
  const db = sqlite as unknown as Db;
  db.execSync('PRAGMA journal_mode = WAL');
  migrate(db);
  // Once only: deleting something later must not bring it back on the next launch.
  if (!one(db, "SELECT 1 AS x FROM settings WHERE key = 'seeded'")) {
    const seed = seedLibrary();
    if (seed && !one(db, 'SELECT 1 AS x FROM books LIMIT 1')) importLibrary(db, seed);
    run(db, "INSERT INTO settings (key, value) VALUES ('seeded', 'true')");
  }
  return db;
}
