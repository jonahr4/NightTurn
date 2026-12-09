// Rows to records and back. Applying a record writes the row exactly as the other device had
// it, with the change triggers quiet so it is not sent straight back.
import { cleanMeta, cleanSplits, need } from '../clean';
import { one, run, transaction, type Db } from '../db/driver';
import { insertSplits } from '../db/write';
import { clearState, setState } from './clock';
import type { Kind, SyncRecord } from './types';

const BOOK = ['title', 'author', 'total_pages', 'current_page', 'shelf', 'rating', 'cover', 'target_date', 'added', 'finished', 'series_name', 'series_position', 'meta'] as const;
const SESSION = ['book_id', 'date', 'at', 'start_page', 'end_page', 'pages', 'seconds'] as const;
const NOTE = ['book_id', 'session_id', 'kind', 'text', 'page', 'at', 'date'] as const;

const pick = (row: Record<string, unknown>, keys: readonly string[]) => Object.fromEntries(keys.map((k) => [k, row[k] ?? null]));

/** The row as a record's fields, or null if it no longer exists. */
export function readFields(db: Db, kind: Kind, id: string): Record<string, unknown> | null {
  switch (kind) {
    case 'book': {
      const row = one<Record<string, unknown>>(db, 'SELECT * FROM books WHERE id = ?', [id]);
      return row ? pick(row, BOOK) : null;
    }
    case 'session': {
      const row = one<Record<string, unknown>>(db, 'SELECT * FROM sessions WHERE id = ?', [id]);
      if (!row) return null;
      const splits = db.getAllSync<{ pages: number; seconds: number }>('SELECT pages, seconds FROM laps WHERE session_id = ? ORDER BY idx', [id]);
      return { ...pick(row, SESSION), splits: splits.map((s) => ({ pages: s.pages, seconds: s.seconds })) };
    }
    case 'note': {
      const row = one<Record<string, unknown>>(db, 'SELECT * FROM notes WHERE id = ?', [id]);
      return row ? pick(row, NOTE) : null;
    }
    case 'setting': {
      const row = one<{ value: string }>(db, 'SELECT value FROM settings WHERE key = ?', [id]);
      return row ? { value: row.value } : null;
    }
    case 'hidden':
      return one(db, 'SELECT 1 AS x FROM hidden WHERE work = ?', [id]) ? {} : null;
  }
}

export function readRecord(db: Db, kind: Kind, id: string, version: number, device: string): SyncRecord {
  const fields = readFields(db, kind, id);
  return fields ? { kind, id, version, device, deleted: false, fields } : { kind, id, version, device, deleted: true };
}

const upsert = (db: Db, table: string, key: string, id: string, cols: readonly string[], f: Record<string, unknown>) =>
  run(
    db,
    `INSERT INTO ${table} (${key}, ${cols.join(', ')}) VALUES (?${', ?'.repeat(cols.length)})
     ON CONFLICT (${key}) DO UPDATE SET ${cols.map((c) => `${c} = excluded.${c}`).join(', ')}`,
    [id, ...cols.map((c) => (f[c] ?? null) as never)],
  );

function write(db: Db, r: SyncRecord): 'applied' | 'kept' {
  const f = r.fields ?? {};
  switch (r.kind) {
    case 'book': {
      if (r.deleted) {
        // A book read on another device in the meantime stays, with its sessions.
        if (one(db, 'SELECT 1 AS x FROM sessions WHERE book_id = ? LIMIT 1', [r.id])) return 'kept';
        run(db, 'DELETE FROM books WHERE id = ?', [r.id]);
        return 'applied';
      }
      need(typeof f.title === 'string' && f.title, 'A synced book has no title.');
      let meta: unknown = null;
      try {
        meta = typeof f.meta === 'string' ? cleanMeta(JSON.parse(f.meta)) : null;
      } catch {
        meta = null;
      }
      upsert(db, 'books', 'id', r.id, BOOK, { ...f, meta: meta ? JSON.stringify(meta) : null });
      return 'applied';
    }
    case 'session': {
      if (r.deleted) {
        run(db, 'DELETE FROM sessions WHERE id = ?', [r.id]);
        run(db, 'UPDATE notes SET session_id = NULL WHERE session_id = ?', [r.id]);
        return 'applied';
      }
      need(one(db, 'SELECT 1 AS x FROM books WHERE id = ?', [String(f.book_id)]), 'The book for this session has not arrived yet.');
      upsert(db, 'sessions', 'id', r.id, SESSION, f);
      run(db, 'DELETE FROM laps WHERE session_id = ?', [r.id]);
      const splits = cleanSplits(f.splits, Number(f.pages), (f.seconds as number | null) ?? null);
      if (splits) insertSplits(db, r.id, splits);
      return 'applied';
    }
    case 'note': {
      if (r.deleted) run(db, 'DELETE FROM notes WHERE id = ?', [r.id]);
      else {
        need(one(db, 'SELECT 1 AS x FROM books WHERE id = ?', [String(f.book_id)]), 'The book for this note has not arrived yet.');
        upsert(db, 'notes', 'id', r.id, NOTE, f);
      }
      return 'applied';
    }
    case 'setting': {
      need(r.id !== 'seeded', 'That setting belongs to one device.');
      if (r.deleted) run(db, 'DELETE FROM settings WHERE key = ?', [r.id]);
      else {
        need(typeof f.value === 'string', 'A synced setting has no value.');
        upsert(db, 'settings', 'key', r.id, ['value'], f);
      }
      return 'applied';
    }
    case 'hidden':
      run(db, r.deleted ? 'DELETE FROM hidden WHERE work = ?' : 'INSERT OR IGNORE INTO hidden (work) VALUES (?)', [r.id]);
      return 'applied';
  }
}

/**
 * Write a fetched record into the library, all or nothing. Returns 'kept' when a deletion
 * was refused to protect reading data. Throws, changing nothing, if the record can't apply.
 */
export function applyRecord(db: Db, r: SyncRecord): 'applied' | 'kept' {
  return transaction(db, () => {
    setState(db, 'applying', '1');
    const out = write(db, r);
    clearState(db, 'applying');
    return out;
  });
}
