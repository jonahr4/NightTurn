// Apple Books covers, from Apple's public iTunes Search API (no key, no account). These are the publisher's own
// artwork for the ebook: never a photo of a used copy. Only covers come from here; Open Library stays the catalogue.
// Plain helpers only, so they can be tested without a network. The requests live in catalog.ts.

export const APPLE_SEARCH = 'https://itunes.apple.com/search';
const ART = 'https://is1-ssl.mzstatic.com/image/thumb/';

/** An ebook search for one book. Apple answers about 20 of these a minute, so they are made one book at a time, never for a list. */
export const appleSearchUrl = (title: string, author: string) =>
  `${APPLE_SEARCH}?term=${encodeURIComponent(`${title.split(':')[0]} ${author.split(',')[0]}`.trim())}&entity=ebook&country=us&limit=10`;

/** The stored part of an artwork URL ('ap:<path>'), or '' for anything that isn't Apple's artwork. */
export function appleRef(url: unknown): string {
  const m = /^https:\/\/is\d-ssl\.mzstatic\.com\/image\/thumb\/([\w./-]+?\.(?:jpg|jpeg|png))\/\d+x\d+bb\.(?:jpg|png)$/.exec(String(url));
  return m && !m[1].includes('..') ? `ap:${m[1]}` : '';
}

export const appleCoverUrl = (path: string, large = true) => `${ART}${path}/${large ? '600x900bb' : '300x450bb'}.jpg`;

/** One ebook Apple lists: what's needed to tell whether it is the book, and its cover. */
export type AppleBook = { title: string; author: string; cover: string };

export const toAppleBooks = (data: any): AppleBook[] =>
  (Array.isArray(data?.results) ? data.results : []).flatMap((r: any) => {
    const cover = appleRef(r?.artworkUrl100);
    return cover && r?.trackName ? [{ title: String(r.trackName), author: String(r.artistName || ''), cover }] : [];
  });
