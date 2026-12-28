// Versioned, forward-only schema migrations tracked in PRAGMA user_version.
// Never edit a shipped step; add a new one to the end.
import { one, transaction, type Db } from './driver';

// Changes made while a fetched record is being applied are not sent back.
const quiet = "NOT EXISTS (SELECT 1 FROM sync_state WHERE key = 'applying')";
const mark = (kind: string, id: string, deleted: string) =>
  `INSERT INTO sync_outbox (kind, id, deleted, changed_at) VALUES ('${kind}', ${id}, ${deleted}, NULL) ON CONFLICT (kind, id) DO UPDATE SET deleted = excluded.deleted, changed_at = NULL;`;
/** Synced tables: [table, record kind, key column, optional row filter]. `seeded` is per device. */
const tracked: [string, string, string, ((row: string) => string)?][] = [
  ['books', 'book', 'id'],
  ['sessions', 'session', 'id'],
  ['notes', 'note', 'id'],
  ['hidden', 'hidden', 'work'],
  ['settings', 'setting', 'key', (row) => `${row}.key <> 'seeded'`],
];

export const MIGRATIONS: string[] = [
  // 1: the first schema
  `
  CREATE TABLE books (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    author TEXT NOT NULL DEFAULT '',
    total_pages INTEGER NOT NULL DEFAULT 0 CHECK (total_pages >= 0),
    current_page INTEGER NOT NULL DEFAULT 0 CHECK (current_page >= 0),
    shelf TEXT NOT NULL CHECK (shelf IN ('current','want','read')),
    rating INTEGER NOT NULL DEFAULT 0 CHECK (rating BETWEEN 0 AND 5),
    cover TEXT NOT NULL DEFAULT '',
    target_date TEXT NOT NULL DEFAULT '',
    added TEXT NOT NULL DEFAULT '',
    finished TEXT NOT NULL DEFAULT '',
    series_name TEXT,
    series_position REAL,
    meta TEXT
  );
  CREATE INDEX books_shelf ON books (shelf);
  CREATE INDEX books_series ON books (series_name, series_position);

  CREATE TABLE sessions (
    id TEXT PRIMARY KEY NOT NULL,
    book_id TEXT NOT NULL REFERENCES books (id) ON DELETE RESTRICT,
    date TEXT NOT NULL,
    at TEXT NOT NULL,
    start_page INTEGER,
    end_page INTEGER,
    pages INTEGER NOT NULL CHECK (pages > 0),
    seconds INTEGER CHECK (seconds IS NULL OR seconds > 0)
  );
  CREATE INDEX sessions_book ON sessions (book_id, at);
  CREATE INDEX sessions_date ON sessions (date);
  CREATE INDEX sessions_at ON sessions (at);

  CREATE TABLE laps (
    session_id TEXT NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
    idx INTEGER NOT NULL,
    pages INTEGER NOT NULL CHECK (pages > 0),
    seconds REAL NOT NULL CHECK (seconds > 0),
    PRIMARY KEY (session_id, idx)
  ) WITHOUT ROWID;

  -- session_id is not a foreign key: a note taken mid-session is written before its session exists.
  CREATE TABLE notes (
    id TEXT PRIMARY KEY NOT NULL,
    book_id TEXT NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    session_id TEXT,
    kind TEXT NOT NULL CHECK (kind IN ('note','quote')),
    text TEXT NOT NULL,
    page INTEGER,
    at TEXT NOT NULL,
    date TEXT NOT NULL
  );
  CREATE INDEX notes_book ON notes (book_id);
  CREATE INDEX notes_session ON notes (session_id);

  CREATE TABLE hidden (work TEXT PRIMARY KEY NOT NULL) WITHOUT ROWID;
  CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL) WITHOUT ROWID;

  -- The timer in progress. At most one row, so a killed app can pick it back up.
  CREATE TABLE live_session (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    session_id TEXT NOT NULL,
    book_id TEXT NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    start_page INTEGER NOT NULL,
    lap_pages INTEGER NOT NULL,
    started_at INTEGER NOT NULL,
    running_since INTEGER,
    accum_ms INTEGER NOT NULL,
    splits TEXT NOT NULL,
    par REAL,
    saved_at INTEGER NOT NULL
  );

  -- Open Library answers, so discovery degrades gracefully offline.
  CREATE TABLE catalog_cache (url TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL, at INTEGER NOT NULL);
  `,
  // 2: iCloud sync (docs/sync.md)
  `
  CREATE TABLE sync_state (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL) WITHOUT ROWID;

  -- Local changes not yet in iCloud. changed_at is stamped from the sync clock after the write.
  CREATE TABLE sync_outbox (
    kind TEXT NOT NULL,
    id TEXT NOT NULL,
    deleted INTEGER NOT NULL,
    changed_at INTEGER,
    PRIMARY KEY (kind, id)
  ) WITHOUT ROWID;

  -- Every record's version as last agreed, deletions included, so a stale copy can't come back.
  CREATE TABLE sync_meta (
    kind TEXT NOT NULL,
    id TEXT NOT NULL,
    version INTEGER NOT NULL,
    device TEXT NOT NULL,
    deleted INTEGER NOT NULL,
    tag TEXT,
    PRIMARY KEY (kind, id)
  ) WITHOUT ROWID;

  -- Fetched records that could not be applied yet, such as a session whose book has not arrived.
  CREATE TABLE sync_inbox (kind TEXT NOT NULL, id TEXT NOT NULL, record TEXT NOT NULL, error TEXT NOT NULL, PRIMARY KEY (kind, id)) WITHOUT ROWID;

  ${tracked
    .map(
      ([table, kind, key, only]) => `
  CREATE TRIGGER sync_${table}_insert AFTER INSERT ON ${table} WHEN ${quiet}${only ? ` AND ${only('NEW')}` : ''} BEGIN ${mark(kind, `NEW.${key}`, '0')} END;
  CREATE TRIGGER sync_${table}_update AFTER UPDATE ON ${table} WHEN ${quiet}${only ? ` AND ${only('NEW')}` : ''} BEGIN ${mark(kind, `NEW.${key}`, '0')} END;
  CREATE TRIGGER sync_${table}_delete AFTER DELETE ON ${table} WHEN ${quiet}${only ? ` AND ${only('OLD')}` : ''} BEGIN ${mark(kind, `OLD.${key}`, '1')} END;
  INSERT INTO sync_outbox (kind, id, deleted, changed_at) SELECT '${kind}', ${key}, 0, 0 FROM ${table}${only ? ` WHERE ${only(table)}` : ''};`,
    )
    .join('')}

  -- Laps travel inside their session's record.
  CREATE TRIGGER sync_laps_insert AFTER INSERT ON laps WHEN ${quiet} BEGIN ${mark('session', 'NEW.session_id', 'NOT EXISTS (SELECT 1 FROM sessions WHERE id = NEW.session_id)')} END;
  CREATE TRIGGER sync_laps_delete AFTER DELETE ON laps WHEN ${quiet} BEGIN ${mark('session', 'OLD.session_id', 'NOT EXISTS (SELECT 1 FROM sessions WHERE id = OLD.session_id)')} END;
  `,
  // 3: each book's default cover, worked out once and shown the same on every screen (lib/defaultCovers.ts).
  // A lookup answer, not the reader's data: never synced or exported.
  `
  CREATE TABLE default_covers (key TEXT PRIMARY KEY NOT NULL, cover TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID;
  `,
  // 4: laps by percent. Null means the running timer laps in pages. The same step as on main (PR #59), so a
  // library opened there still opens on this branch.
  `
  ALTER TABLE live_session ADD COLUMN lap_percent INTEGER;
  `,
];

export function migrate(db: Db, steps = MIGRATIONS) {
  db.execSync('PRAGMA foreign_keys = ON');
  const from = one<{ user_version: number }>(db, 'PRAGMA user_version')!.user_version;
  if (from > steps.length) throw new Error('This library was written by a newer version of NightTurn.');
  for (let v = from; v < steps.length; v++) {
    transaction(db, () => {
      db.execSync(steps[v]);
      db.execSync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
