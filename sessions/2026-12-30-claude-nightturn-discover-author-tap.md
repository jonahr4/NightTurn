# 2026-12-30, claude, nightturn-discover-author-tap

## Goal
The author's name on a book opened from Discover opens that author's books, and the two book views read the same.

## Did
- `lib/bookInfo.ts`: a shelf book and a catalogue card both become one `BookInfo`.
- `components/BookInfo.tsx`: the shared header, author button and About section, used by `screens/Book.tsx` and `screens/Found.tsx`.
- `catalog.authorKey(name)`: finds an author's key by name, for books only Google lists.
- Tests in `tests/book-info.test.ts` and `tests/catalog.test.ts`; new steps in `.maestro/discover.yaml`.

## Decisions
- Two screens stay: one edits a saved book and its reading record, the other picks an edition and adds it.
- The name keeps its plain colour, as on the library page.

## Open items
- Should a book already on a shelf open its library page straight from Discover? Today it opens the sheet, and `.maestro/series.yaml` expects that.
