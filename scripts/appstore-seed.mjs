// The demo library the App Store package is captured from: real, popular books (fiction and
// nonfiction, many authors) and a believable year of reading by one made-up reader. It replaces
// the owner's own library (seed/library.json) only while scripts/appstore-package.mjs captures,
// and is never bundled into the app.
//
//   node scripts/appstore-seed.mjs        writes appstore/package/seed/library.json
//
// Change a book, its order or the reading curve below and run it again. Titles, authors and page
// counts are the books' own; Open Library's work and author keys are looked up once and kept in
// appstore/package/seed/catalog.json so a rebuild needs no network. The sessions are invented
// (deterministic, seeded): this is demo data for a fictional reader, and the screenshots say so
// nowhere because every number on them is what the app works out from it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '..', 'appstore', 'package', 'seed');
/** The evening the screenshots are taken: the clock is pinned here (9:41 PM, Apple's usual time). */
export const TODAY = '2026-12-10';

// [title, author, pages, kind, series, rating] in reading order. kind: f fiction, n nonfiction (read a little slower).
const READ_2025 = [
  ['Lessons in Chemistry', 'Bonnie Garmus', 390, 'f', '2025-08-14'],
  ['Remarkably Bright Creatures', 'Shelby Van Pelt', 368, 'f', '2025-09-10'],
  ['Educated', 'Tara Westover', 334, 'n', '2025-10-05'],
  ['Tomorrow, and Tomorrow, and Tomorrow', 'Gabrielle Zevin', 416, 'f', '2025-11-02'],
  ['Project Hail Mary', 'Andy Weir', 476, 'f', '2025-12-01'],
  ['Sapiens', 'Yuval Noah Harari', 443, 'n', '2025-12-29'],
];
// Thirty-two books: with the two in hand that is the 34 of the goal, which the app's shelf (17 spines a row)
// draws as two full rows. Keep finished + in hand = GOALS.books_year, and the goal a multiple of 17.
const READ_2026 = [
  ['Fourth Wing', 'Rebecca Yarros', 498, 'f', { name: 'The Empyrean', position: 1 }, 5],
  ['Small Things Like These', 'Claire Keegan', 128, 'f', null, 4],
  ['James', 'Percival Everett', 303, 'f', null, 4],
  ['The Anxious Generation', 'Jonathan Haidt', 385, 'n', null, 4],
  ['The Midnight Library', 'Matt Haig', 304, 'f', null, 4],
  ['Iron Flame', 'Rebecca Yarros', 623, 'f', { name: 'The Empyrean', position: 2 }, 5],
  ['Tuesdays with Morrie', 'Mitch Albom', 192, 'n', null, 4],
  ['Demon Copperhead', 'Barbara Kingsolver', 548, 'f', null, 4],
  ['Piranesi', 'Susanna Clarke', 272, 'f', null, 4],
  ['Outlive', 'Peter Attia', 496, 'n', null, 3],
  ['The Thursday Murder Club', 'Richard Osman', 384, 'f', null, 4],
  ['Intermezzo', 'Sally Rooney', 448, 'f', null, 4],
  ['Orbital', 'Samantha Harvey', 144, 'f', null, 4],
  ['The Women', 'Kristin Hannah', 471, 'f', null, 5],
  ['Four Thousand Weeks', 'Oliver Burkeman', 288, 'n', null, 4],
  ['The Housemaid', 'Freida McFadden', 336, 'f', { name: 'The Housemaid', position: 1 }, 4],
  ['Before the Coffee Gets Cold', 'Toshikazu Kawaguchi', 272, 'f', null, 3],
  ['Onyx Storm', 'Rebecca Yarros', 527, 'f', { name: 'The Empyrean', position: 3 }, 5],
  ['Abundance', 'Ezra Klein', 304, 'n', null, 3],
  ['Funny Story', 'Emily Henry', 400, 'f', null, 4],
  ['Martyr!', 'Kaveh Akbar', 352, 'f', null, 4],
  ['Klara and the Sun', 'Kazuo Ishiguro', 320, 'f', null, 4],
  ['Crying in H Mart', 'Michelle Zauner', 256, 'n', null, 4],
  ['Station Eleven', 'Emily St. John Mandel', 352, 'f', null, 4],
  ['The God of the Woods', 'Liz Moore', 480, 'f', null, 5],
  ['A Psalm for the Wild-Built', 'Becky Chambers', 160, 'f', null, 4],
  ['Yellowface', 'R. F. Kuang', 336, 'f', null, 4],
  ['The Let Them Theory', 'Mel Robbins', 320, 'n', null, 3],
  ['The Vanishing Half', 'Brit Bennett', 352, 'f', null, 4],
  ['The Creative Act', 'Rick Rubin', 432, 'n', null, 4],
  ['The Wedding People', 'Alison Espach', 384, 'f', null, 4],
  ['Great Big Beautiful Life', 'Emily Henry', 432, 'f', null, 4],
];
// Being read tonight. The first is the evening book the screenshots follow; the second is read in the mornings.
const CURRENT = [
  ['Sunrise on the Reaping', 'Suzanne Collins', 400, 'f', { name: 'The Hunger Games', position: 5 }, '2026-11-29'],
  ['Atomic Habits', 'James Clear', 320, 'n', null, '2026-11-16'],
];
const WANT = [
  ['Katabasis', 'R. F. Kuang', 560],
  ['The Emperor of Gladness', 'Ocean Vuong', 416],
  ['Dungeon Crawler Carl', 'Matt Dinniman', 444],
  ['Theo of Golden', 'Allen Levi', 476],
  ['Wind and Truth', 'Brandon Sanderson', 1344],
];
const GOALS = { books_year: 34, pages_day: 25 };
// Discover's "Popular right now" is Open Library's live weekly list (cached in raw/net/ at capture). These are
// recommendations the reader has hidden with the app's own Hide button: covers that are photos of used copies
// with shop or library stickers, adult titles, and a title shown in another language. Check the list after a
// fresh capture; the week's list changes.
const HIDDEN = [
  'OL1968368W', // The 48 Laws of Power: Open Library's cover is a photo with a shop's price sticker
  'OL2010879W', // Rich Dad, Poor Dad: a library copy, barcode sticker
  'OL1063267W', // How to Win Friends and Influence People: a photo of an old worn copy
  'OL27310398W', 'OL27297240W', // Haunting Adeline, Hunting Adeline: adult dark romance
  'OL21216897W', // Talking With Psychopaths and Savages
  'OL24390422W', // Twisted Love: adult romance
  'OL38128674W', // Lights Out: adult romance
  'OL22367098W', // The art of persuasion
  'OL25740044W', // Esquire's The New Rules for Men
  'OL17590212W', // a swear word in the title
  'OL19744000W', // title in Japanese
  'OL796465W', // title in Portuguese (O Alquimista)
  'OL498556W', // title in German (Die Verwandlung)
];

// Seconds a page across the year: slower in January, quicker by December (the story the Speed screen tells).
const paceAt = (t) => 57 - 15 * t; // t: 0 on Jan 1, 1 on Dec 31

let seed = 20261210;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const between = (a, b) => a + (b - a) * rnd();
const day = (d) => d.toISOString().slice(0, 10);
const addDays = (s, n) => day(new Date(Date.parse(`${s}T12:00:00Z`) + n * 864e5));
const yearFrac = (s) => (Date.parse(`${s}T00:00:00Z`) - Date.parse('2026-01-01T00:00:00Z')) / (365 * 864e5);
// Local evening (America/New_York, UTC-5 in winter, -4 in summer) to an ISO instant.
const at = (date, hour, minute) => {
  const m = Number(date.slice(5, 7));
  const off = m >= 4 && m <= 10 ? 4 : 5;
  return new Date(Date.parse(`${date}T00:00:00Z`) + ((hour + off) * 60 + minute) * 60e3).toISOString();
};

async function catalogue(all) {
  const file = join(dir, 'catalog.json');
  const known = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  for (const [title, author] of all) {
    const k = `${title} | ${author}`;
    if (known[k]) continue;
    const url = `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}&author=${encodeURIComponent(author)}&fields=key,title,author_key,cover_i,first_publish_year&limit=1`;
    const doc = (await (await fetch(url, { headers: { 'User-Agent': 'NightTurn-appstore-seed/1.0' } })).json()).docs?.[0];
    if (!doc) throw new Error(`Open Library has no "${title}" by ${author}`);
    known[k] = { work: doc.key.replace('/works/', ''), author_keys: (doc.author_key || []).slice(0, 2), cover: doc.cover_i || 0, year: doc.first_publish_year || 0 };
    console.log('looked up', title, known[k].work);
    await new Promise((r) => setTimeout(r, 400));
  }
  writeFileSync(file, JSON.stringify(known, null, 1) + '\n');
  return known;
}

const all = [...READ_2025, ...READ_2026, ...CURRENT, ...WANT];
const cat = await catalogue(all);
const books = [];
const laps = [];
let n = 0;
const book = (title, author, pages, shelf, extra = {}) => {
  const c = cat[`${title} | ${author}`];
  const b = {
    id: `d${++n}`, title, author, total_pages: pages, current_page: shelf === 'read' ? pages : 0, shelf, rating: 0,
    cover: c.cover ? `ol:${c.cover}` : '', target_date: '', added: TODAY, finished: '',
    meta: { work: c.work, author_keys: c.author_keys, year: c.year, checked: TODAY },
    ...extra,
  };
  books.push(b);
  return b;
};

/** One sitting: laps of ten pages (the rest in the last), each a little different. Untimed sittings are what the
 * app calls logging pages by hand: they count for pages, streaks and finishes, and stay off the speed charts. */
function sit(b, date, from, pages, pace, hour, timed = true) {
  const splits = [];
  for (let p = 0; p < pages; p += 10) {
    const k = Math.min(10, pages - p);
    splits.push({ pages: k, seconds: Math.round(k * pace * between(0.9, 1.1)) });
  }
  const seconds = timed ? splits.reduce((t, s) => t + s.seconds, 0) : null;
  laps.push({
    id: `s${String(laps.length + 1).padStart(4, '0')}`, date, at: at(date, hour, Math.floor(between(0, 59))), book_id: b.id, pages,
    start_page: from, end_page: from + pages, seconds, pace: timed ? Math.round((seconds / pages) * 100) / 100 : null, ...(timed ? { splits } : {}),
  });
}

for (const [title, author, pages, , finished] of READ_2025) book(title, author, pages, 'read', { added: addDays(finished, -30), finished, rating: 4 });

// 2026: books one after another, a sitting most evenings, the habit firming up as the year goes on.
// The reader times about two evenings a month (TIMED_EVERY) and logs the rest by hand, so "every session" is a line
// of about thirty points the eye can follow, not hundreds on top of each other.
const TIMED_EVERY = 16; // days
let lastTimed = '2025-12-01';
let date = '2026-01-02';
for (const [title, author, pages, kind, series, rating] of READ_2026) {
  const b = book(title, author, pages, 'read', { added: addDays(date, -2), rating, ...(series ? { series } : {}) });
  let page = 0;
  let first = true;
  while (page < pages) {
    const t = yearFrac(date);
    const skip = date >= '2026-10-20' ? false : rnd() < 0.28 - 0.22 * t; // more nights read as the year goes on; none missed since Oct 20
    if (skip && !first) { date = addDays(date, 1); continue; }
    const want = Math.round(between(32, 48) + 10 * t);
    const read = Math.min(pages - page, want);
    const warm = page < pages * 0.15 ? 1.06 : 1; // the first chapters of a book go slower
    const timed = read >= 20 && Date.parse(date) - Date.parse(lastTimed) >= TIMED_EVERY * 864e5;
    if (timed) lastTimed = date;
    sit(b, date, page, read, paceAt(t) * (kind === 'n' ? 1.04 : 1) * warm * between(0.98, 1.02), Math.floor(between(21, 23)), timed);
    page += read;
    first = false;
    date = addDays(date, 1);
  }
  b.finished = laps.at(-1).date;
  b.current_page = pages;
}

// Tonight's two books. The evening book starts slow and gets quicker (Speed's "then and now").
const [evening, morning] = CURRENT.map(([title, author, pages, , series, added]) => book(title, author, pages, 'current', { added, ...(series ? { series } : {}) }));
{
  let page = 0;
  // Picked up the evening after the last book was finished, a sitting every night up to last night, about 242 pages in.
  let d = addDays(date, 0);
  evening.added = d;
  const nights = Math.round((Date.parse(`${TODAY}T12:00:00Z`) - Date.parse(`${d}T12:00:00Z`)) / 864e5);
  const plan = Array.from({ length: nights }, (_, k) => Math.round((242 / nights) * (0.8 + 0.4 * (k / Math.max(1, nights - 1))) * between(0.9, 1.1)));
  for (const [k, read] of plan.entries()) {
    const t = k / (plan.length - 1);
    sit(evening, d, page, read, (47 - 7 * t) * between(0.97, 1.03), Math.floor(between(21, 23)), k % 2 === 0 || k === plan.length - 1);
    page += read;
    d = addDays(d, 1);
  }
  evening.current_page = page;
  // Mornings with Atomic Habits, a few times a week.
  let mp = 0;
  for (let d2 = CURRENT[1][5]; d2 < TODAY; d2 = addDays(d2, 1)) {
    if (rnd() < 0.45) continue;
    const read = Math.round(between(10, 18));
    sit(morning, d2, mp, read, paceAt(yearFrac(d2)) * 1.18 * between(0.95, 1.05), 7, false);
    mp += read;
  }
  morning.current_page = mp;
}
for (const [title, author, pages] of WANT) book(title, author, pages, 'want', { added: addDays(TODAY, -Math.floor(between(3, 60))) });

laps.sort((a, b) => a.at.localeCompare(b.at));
const lib = { settings: { lap_pages: 10, goals: GOALS }, books, laps, notes: [], hidden: HIDDEN, version: 2 };
writeFileSync(join(dir, 'library.json'), JSON.stringify(lib, null, 1) + '\n');
const y26 = books.filter((b) => b.finished.startsWith('2026')).length;
console.log(`${books.length} books (${y26} finished in 2026), ${laps.length} sessions (${laps.filter((l) => l.pace).length} timed), last on ${laps.at(-1).date}; evening book at page ${evening.current_page}`);
if (y26 + CURRENT.length !== GOALS.books_year) throw new Error('the shelf would not be full rows: finished + in hand must equal the goal');
