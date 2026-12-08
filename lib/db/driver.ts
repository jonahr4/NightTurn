// The few calls the data layer needs. expo-sqlite satisfies this on the phone,
// node:sqlite satisfies it in tests, so the same SQL is tested that ships.
export type Value = string | number | null;

export interface Db {
  execSync(sql: string): void;
  runSync(sql: string, params: Value[]): unknown;
  getAllSync<T>(sql: string, params: Value[]): T[];
  withTransactionSync(task: () => void): void;
}

export const one = <T>(db: Db, sql: string, params: Value[] = []): T | undefined => db.getAllSync<T>(sql, params)[0];
export const run = (db: Db, sql: string, params: Value[] = []) => void db.runSync(sql, params);

const open = new WeakSet<Db>();

/** All or nothing. A transaction inside another one joins it. */
export function transaction<T>(db: Db, task: () => T): T {
  if (open.has(db)) return task();
  let out!: T;
  open.add(db);
  try {
    db.withTransactionSync(() => {
      out = task();
    });
  } finally {
    open.delete(db);
  }
  return out;
}
