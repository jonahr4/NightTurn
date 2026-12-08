// Versioned, forward-only schema migrations tracked in PRAGMA user_version.
// Never edit a shipped step; add a new one to the end.
import { one, transaction, type Db } from './driver';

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
];

export function migrate(db: Db, steps = MIGRATIONS) {
  db.execSync('PRAGMA foreign_keys = ON');
  const from = one<{ user_version: number }>(db, 'PRAGMA user_version')!.user_version;
  if (from > steps.length) throw new Error('This library was written by a newer version of Marginalia.');
  for (let v = from; v < steps.length; v++) {
    transaction(db, () => {
      db.execSync(steps[v]);
      db.execSync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
