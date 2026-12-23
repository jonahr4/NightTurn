// One default cover per book, worked out once and the same on every screen.
import { describe, expect, test } from '@jest/globals';
import { coverKey, createDefaultCovers, PACE, type CoverAsk } from '../lib/defaultCovers';

const ask = (title: string, work = ''): CoverAsk => ({ key: coverKey({ work, title, author: 'A. Writer' }), title, author: 'A. Writer' });

/** A resolver with an in-memory table, answers by title, and a clock and pauses the test controls. */
function setup(answers: Record<string, string | null | Error>, opts: { rows?: { key: string; cover: string; at: number }[]; known?: (b: CoverAsk) => boolean } = {}) {
  const table = new Map((opts.rows ?? []).map((r) => [r.key, r]));
  const asked: string[] = [];
  const waits: number[] = [];
  let clock = 1_000_000;
  const found: string[] = [];
  const covers = createDefaultCovers({
    load: () => [...table.values()],
    save: (key, cover, at) => void table.set(key, { key, cover, at }),
    lookup: async (b) => {
      asked.push(b.title);
      const a = answers[b.title];
      if (a instanceof Error) throw a;
      return a === undefined ? '' : a;
    },
    known: opts.known,
    onFound: (key) => void found.push(key),
    wait: async (ms) => void waits.push(ms),
    now: () => clock,
  });
  const settle = async () => {
    for (let i = 0; i < 50 && (covers.pending() || asked.length === 0); i++) await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
  };
  return { covers, table, asked, waits, found, settle, tick: (ms: number) => (clock += ms) };
}

describe('the key a default is filed under', () => {
  test('the catalogue work when known, else title and author', () => {
    expect(coverKey({ work: 'OL1W', title: 'Dune', author: 'Frank Herbert' })).toBe('OL1W');
    expect(coverKey({ title: 'Dune', author: 'Frank Herbert' })).toBe(coverKey({ title: 'dune', author: 'frank herbert' }));
    expect(coverKey({ title: 'Dune', author: 'Frank Herbert' })).not.toBe(coverKey({ title: 'Dune Messiah', author: 'Frank Herbert' }));
  });
});

describe('working out a default', () => {
  test('unknown until looked up, then kept on the phone and told to whoever is drawing it', async () => {
    const s = setup({ Dune: 'ap:x/dune.jpg' });
    const told: number[] = [];
    s.covers.subscribe(() => told.push(1));
    expect(s.covers.peek(ask('Dune', 'OL1W').key)).toBeUndefined();
    s.covers.request(ask('Dune', 'OL1W'));
    await s.settle();
    expect(s.covers.peek('OL1W')).toBe('ap:x/dune.jpg');
    expect(s.table.get('OL1W')?.cover).toBe('ap:x/dune.jpg');
    expect(s.found).toEqual(['OL1W']);
    expect(told.length).toBeGreaterThan(0);
  });

  test('a default once found is never looked up again, even after a restart', async () => {
    const first = setup({ Dune: 'ap:x/dune.jpg' });
    first.covers.request(ask('Dune', 'OL1W'));
    await first.settle();
    const again = setup({ Dune: 'gv:other' }, { rows: [...first.table.values()] });
    again.tick(400 * 864e5);
    again.covers.request(ask('Dune', 'OL1W'));
    expect(again.covers.peek('OL1W')).toBe('ap:x/dune.jpg');
    expect(again.asked).toEqual([]);
  });

  test("a book no store has is remembered as none, and asked about again after a month", async () => {
    const s = setup({ Obscure: '' });
    s.covers.request(ask('Obscure'));
    await s.settle();
    expect(s.covers.peek(ask('Obscure').key)).toBe('');
    s.covers.request(ask('Obscure'));
    expect(s.asked).toEqual(['Obscure']);
    s.tick(31 * 864e5);
    s.covers.request(ask('Obscure'));
    await s.settle();
    expect(s.asked).toEqual(['Obscure', 'Obscure']);
  });

  test("a lookup that couldn't be made settles nothing: the book's own picture shows, and the queue rests", async () => {
    const s = setup({ Dune: null, Emma: new Error('offline') });
    s.covers.request(ask('Dune'));
    await s.settle();
    s.covers.request(ask('Emma'));
    await s.settle();
    expect(s.covers.peek(ask('Dune').key)).toBe('');
    expect(s.table.size).toBe(0);
    expect(s.waits.filter((w) => w > PACE).length).toBe(2);
    s.covers.retry();
    expect(s.covers.peek(ask('Dune').key)).toBeUndefined();
  });

  test("paced for Apple's limit, except when the answer was already on the phone", async () => {
    const s = setup({ A: 'ap:a.jpg', B: 'ap:b.jpg', C: 'ap:c.jpg' }, { known: (b) => b.title === 'B' });
    for (const t of ['A', 'B', 'C']) s.covers.request(ask(t), false);
    await s.settle();
    expect(s.asked).toEqual(['A', 'B', 'C']);
    expect(s.waits).toEqual([PACE, PACE]);
  });

  test('a book on screen goes ahead of the shelves warming up; asking twice queues it once', async () => {
    const s = setup({});
    s.covers.request(ask('Shelf 1'), false);
    s.covers.request(ask('Shelf 2'), false);
    s.covers.request(ask('Shelf 2'), false);
    s.covers.request(ask('On screen'));
    await s.settle();
    expect(s.asked).toEqual(['Shelf 1', 'On screen', 'Shelf 2']);
  });
});
